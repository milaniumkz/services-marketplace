import {adminUserSearch} from './admin-user-search';
import {networkLocation} from './ip-geolocation';
import {qualifiedVoteSql} from './listing-reactions';
import {randomUUID} from 'node:crypto';
import {editableContent} from './content-revisions';
import {AsyncLocalStorage} from 'node:async_hooks';
import {adminOrderConditions} from './admin-order-filters';
import {enabledCountries} from './country-access';
import { PGlite } from '@electric-sql/pglite';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';

interface Database {
  exec(sql:string):Promise<unknown>;
  query<T extends Record<string,any> = any>(sql:string,params?:any[]):Promise<{rows:T[]}>;
  close():Promise<void>;
}
class ServerPostgres implements Database {
  private client:Client;
  private connected:Promise<void>;
  constructor(url:string){this.client=new Client({connectionString:url});this.connected=this.client.connect().then(()=>{});}
  async exec(sql:string){await this.connected;await this.client.query(sql);}
  async query<T extends Record<string,any>>(sql:string,params?:any[]){await this.connected;return this.client.query<T>(sql,params);}
  async close(){await this.connected;await this.client.end();}
}

export type RecordData = { id: string; kind: string; owner: string; country: string; version: number; created_at: string; [key: string]: any };
export class Store {
  readonly db: Database;
  private readonly adminReads = new AsyncLocalStorage<boolean>();
  // Admin read models share one SQL view, including pagination, aggregates and
  // nested lookups. Writes and background retention jobs always use base tables.
  withAdminReads<T>(run:()=>Promise<T>):Promise<T>{return this.adminReads.run(true,run);}

  transitionKinds?:Set<string>;
  transitionHook?:(before:RecordData|undefined,after:RecordData)=>Promise<void>;
  contentHook?: (data:RecordData)=>Promise<void>;
  constructor(path = process.env.JOBA_DATA_DIR ?? resolve(__dirname, '../../../.local/joba')) {
    if(process.env.NODE_ENV==='production'&&!process.env.DATABASE_URL)throw Error('Production requires a regional PostgreSQL DATABASE_URL');
    if(process.env.NODE_ENV==='production'&&!['KZ','KG','RU','BY'].includes(process.env.JOBA_REGION??''))throw Error('Production requires an explicit JOBA_REGION');
    if(process.env.DATABASE_URL&&path!=='memory://')this.db=new ServerPostgres(process.env.DATABASE_URL);
    else {if(path!=='memory://')mkdirSync(path,{recursive:true});this.db=new PGlite(path);}
    const database=this.db;
    this.db={exec:sql=>database.exec(sql),close:()=>database.close(),query:(sql,params)=>database.query(
      this.adminReads.getStore()&&/^\s*(SELECT|WITH)\b/i.test(sql)
        ?sql.replace(/\brecords\b/g,'admin_visible_records'):sql,params)};
  }
  async initialize() {
    enabledCountries();
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0002_runtime.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0003_rate_limits.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0004_account_views.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0005_invite_queries.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0006_ranking_votes.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0007_product_queries.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0008_push_campaigns.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0009_conversation_inbox.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0010_refund_balances.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0011_reference_catalog.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0012_password_minimum.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0013_city_location_lookup.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0014_refresh_receipts.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0015_admin_visible_records.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0016_restore_approved_selfie_avatars.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0017_direct_listing_publication.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0018_mobile_crash_reports.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0019_limited_archive_retention.up.sql"), "utf8"));
    await this.db.exec(readFileSync(resolve(__dirname, "../migrations/0020_profile_views_and_work_votes.up.sql"), "utf8"));
  }
  async all(kind: string, country?: string): Promise<RecordData[]> {
    const r = await this.db.query<{data: RecordData}>('SELECT data FROM records WHERE kind=$1 AND ($2::text IS NULL OR country=$2) ORDER BY id', [kind, country==='ALL'?null:country ?? null]);
    return r.rows.map(x => x.data);
  }
  async select(kind:string,country:string,options:{organicOnly?:boolean;adminOrder?:any;member?:string;subjectUser?:string;owner?:string;recipient?:string;boostBucket?:string;inviteState?:string;caseActor?:string;caseBucket?:string;participant?:string;executor?:string;statuses?:string[];after?:string;limit?:number;city?:string;category?:string;search?:string;sourceId?:string;near?:{latitude:number;longitude:number;radius:number};publicActor?:string;endUserOnly?:boolean;phoneAccess?:boolean;excludeDeleted?:boolean;newestFirst?:boolean;workMode?:string;priceMin?:number;priceMax?:number;ratingMin?:number;verifiedOnly?:boolean;ranking?:{windowDays:number;dislikeWeight:number;ageDays:number;sort:'popular'|'new'}}={}) {
    let nearbyLocation:string|undefined;
    const args:any[]=[kind,country],where=['kind=$1',"($2='ALL' OR country=$2)"];
    const bind=(value:any)=>{args.push(value);return '$'+args.length;};
    if(options.adminOrder)where.push(...adminOrderConditions(options.adminOrder,bind));
    if(options.owner)where.push('owner='+bind(options.owner));
    if(options.member)where.push("COALESCE(data->'members','[]'::jsonb) ? "+bind(options.member));
    if(kind==='order')where.push("COALESCE(data->>'status','')<>'deleted'");
    if(options.excludeDeleted)where.push("COALESCE(data->>'status','')<>'deleted'");
    if(options.endUserOnly)where.push("COALESCE(jsonb_array_length(data->'staff_permissions'),0)=0");
    if(options.recipient)where.push("data->>'recipient_id'="+bind(options.recipient));
    if(options.subjectUser)where.push(`data->>'subject_user_id'=${bind(options.subjectUser)}`);
    if(options.caseActor){const actor=bind(options.caseActor);where.push(`(owner=${actor} OR data->>'subject_user_id'=${actor} AND COALESCE(data->>'reporter_private','false')<>'true')`);}
    if(options.caseBucket)where.push("data->>'status' "+(options.caseBucket==='resolved'?'IN':'NOT IN')+" ('resolved','closed','dismissed')");

    if(options.boostBucket){
      const live="(data->>'status' IN('reserved','payment_pending','scheduled','active','paused','resolution_required') AND (data->>'status'='resolution_required' OR COALESCE(CASE WHEN data->>'status' IN('reserved','payment_pending') THEN data->>'reservation_expires_at' END,data->>'ends_at')::timestamptz>CURRENT_TIMESTAMP))";
      where.push(options.boostBucket==='active'?live:'NOT '+live);
    }
    if(options.inviteState){
      if(options.inviteState==='pending')where.push("data->>'status'='pending' AND (data->>'expires_at' IS NULL OR (data->>'expires_at')::timestamptz > CURRENT_TIMESTAMP)");
      else if(options.inviteState==='expired')where.push("(data->>'status'='expired' OR data->>'status'='pending' AND (data->>'expires_at')::timestamptz <= CURRENT_TIMESTAMP)");
      else where.push("data->>'status'="+bind(options.inviteState));
    }

    if(options.executor)where.push("data->>'executor_id'="+bind(options.executor));
    if(options.participant){const participant=bind(options.participant);where.push(`(owner=${participant} OR data->>'executor_id'=${participant})`);}
    if(options.statuses)where.push("data->>'status'=ANY("+bind(options.statuses)+'::text[])');
    if(options.after){const cursor=bind(options.after);where.push(options.newestFirst?`(COALESCE(r.data->>'created_at',''),r.id)<(SELECT COALESCE(previous.data->>'created_at',''),previous.id FROM records previous WHERE previous.id=${cursor}::uuid)`:'id>'+cursor+'::uuid');}
    if(options.sourceId)where.push("data->>'source_id'="+bind(options.sourceId));
    if(options.city){const city=bind(options.city);where.push(kind==='contractor'?`(data->>'city'=${city} OR COALESCE(data->'service_cities','[]'::jsonb) ? ${city})`:"data->>'city'="+city);}
    if(kind==='contractor'){
      if(options.workMode)where.push("COALESCE(data->'work_modes','[\"onsite\"]'::jsonb) ? "+bind(options.workMode));
      if(options.priceMin!==undefined)where.push("(data->'price'->>'amount_min')::numeric >= "+bind(options.priceMin));
      if(options.priceMax!==undefined)where.push("(data->'price'->>'amount_min')::numeric <= "+bind(options.priceMax));
      if(options.ratingMin!==undefined)where.push(`COALESCE((SELECT avg((review.data->>'rating')::numeric) FROM records review WHERE review.kind='review' AND review.country=r.country AND review.data->>'target_id'=r.owner AND review.data->>'status'='published' AND COALESCE(review.data->>'moderation_status','') NOT IN ('quarantined','hidden','rejected')),0) >= ${bind(options.ratingMin)}`);
    }
    if(options.category){const category=bind(options.category);where.push(`EXISTS(WITH RECURSIVE category_scope(id) AS (SELECT ${category}::text UNION SELECT COALESCE(c.data->'payload'->>'category_id',c.id::text) FROM records c JOIN category_scope parent ON c.data->'payload'->>'parent_id'=parent.id WHERE c.kind='category' AND c.country=$2 AND c.data->>'status'='effective') SELECT 1 FROM category_scope s WHERE r.data->>'category_id'=s.id OR COALESCE(r.data->'category_ids','[]'::jsonb) ? s.id)`);}
    if(options.near){
      const lat=bind(options.near.latitude),lon=bind(options.near.longitude),radius=bind(options.near.radius);
      const location=`COALESCE(CASE WHEN jsonb_typeof(r.data->'public_location'->'latitude')='number' AND jsonb_typeof(r.data->'public_location'->'longitude')='number' THEN r.data->'public_location' END,(SELECT jsonb_build_object('latitude',city.data->'latitude','longitude',city.data->'longitude','precision','city') FROM records city WHERE city.kind='city' AND city.country=r.country AND city.data->>'status'='active' AND lower(trim(city.data->>'name'))=lower(trim(r.data->>'city')) AND jsonb_typeof(city.data->'latitude')='number' AND jsonb_typeof(city.data->'longitude')='number' ORDER BY (city.data->>'population')::numeric DESC NULLS LAST,city.id LIMIT 1))`;

      nearbyLocation=location;
      where.push(`EXISTS(SELECT 1 FROM (SELECT ${location} AS point) geo WHERE jsonb_typeof(geo.point->'latitude')='number' AND jsonb_typeof(geo.point->'longitude')='number' AND 6371*ACOS(LEAST(1,GREATEST(-1,SIN(RADIANS(${lat}::numeric))*SIN(RADIANS((geo.point->>'latitude')::numeric))+COS(RADIANS(${lat}::numeric))*COS(RADIANS((geo.point->>'latitude')::numeric))*COS(RADIANS((geo.point->>'longitude')::numeric-${lon}::numeric)))))<=${radius}::numeric)`);
    }
    if(options.verifiedOnly)where.push("EXISTS(SELECT 1 FROM records account WHERE account.kind='user' AND account.id::text=r.owner AND account.country=r.country AND account.data->>'verification'='passed')");
    if(options.publicActor){
      const viewer=bind(options.publicActor);
      where.push("COALESCE(data->>'moderation_status','') NOT IN ('quarantined','hidden','rejected')");
      where.push(`NOT EXISTS(SELECT 1 FROM records block WHERE block.kind='pair_block' AND block.country=r.country AND block.data->>'status'='active' AND ((block.owner=${viewer} AND block.data->>'target_id'=r.owner) OR (block.owner=r.owner AND block.data->>'target_id'=${viewer})))`);
      where.push(`EXISTS(SELECT 1 FROM records account WHERE account.kind='user' AND account.id::text=r.owner AND account.country=r.country AND account.data->>'status'='active')`);
      if(kind==='order')where.push("(data->>'expires_at')::timestamptz > CURRENT_TIMESTAMP");
    }
    if(options.search&&kind==='user'&&options.endUserOnly){
      where.push(adminUserSearch(options.search,!!options.phoneAccess,bind));
    }else if(options.search){const parameter=bind('%'+options.search+'%');
      if(kind==='conversation'&&options.member){const actor=bind(options.member);where.push(`(EXISTS(SELECT 1 FROM records linked WHERE linked.country=r.country AND (linked.kind='order' AND linked.id::text=r.data->>'order_id' AND linked.data->>'title' ILIKE ${parameter} OR linked.kind='user' AND COALESCE(r.data->'members','[]'::jsonb) ? linked.id::text AND linked.id::text<>${actor} AND linked.data->>'display_name' ILIKE ${parameter})))`);}
      else if(['order','contractor'].includes(kind))where.push(`(r.id::text ILIKE ${parameter} OR r.owner ILIKE ${parameter} OR r.data->>'title' ILIKE ${parameter} OR r.data->>'display_name' ILIKE ${parameter} OR r.data->>'description' ILIKE ${parameter} OR r.data->'category_snapshot'->>'title' ILIKE ${parameter} OR EXISTS(SELECT 1 FROM records category WHERE category.kind='category' AND category.country=r.country AND category.data->>'status'='effective' AND (r.data->>'category_id'=COALESCE(category.data->'payload'->>'category_id',category.id::text) OR COALESCE(r.data->'category_ids','[]'::jsonb) ? COALESCE(category.data->'payload'->>'category_id',category.id::text)) AND (category.data->>'title' ILIKE ${parameter} OR (category.data->'payload'->'labels')::text ILIKE ${parameter})))`);
      else where.push(`(id::text ILIKE ${parameter} OR owner ILIKE ${parameter} OR data->>'event' ILIKE ${parameter} OR data->>'title' ILIKE ${parameter} OR data->>'display_name' ILIKE ${parameter} OR data->>'subject' ILIKE ${parameter})`);
    }
    const projection=kind==='contractor'&&options.publicActor&&nearbyLocation?`(r.data || jsonb_build_object('public_location',${nearbyLocation},'location_approximate',COALESCE((${nearbyLocation})->>'precision','')='city'))`:'r.data';
    if(options.ranking){
      const ranking=options.ranking,cutoff=bind(new Date(Date.now()-ranking.windowDays*86400000).toISOString());
      const alpha=bind(ranking.dislikeWeight),decay=bind(ranking.ageDays),viewer=options.publicActor?bind(options.publicActor):undefined;
      const published="COALESCE(NULLIF(data->>'published_at','')::timestamptz,(data->>'created_at')::timestamptz)";
      const likes='COALESCE(vcounts.likes,0)',dislikes='COALESCE(vcounts.dislikes,0)';
      const score=`GREATEST(0,LN(1+${likes})-${alpha}::numeric*LN(1+${dislikes}))*EXP(-GREATEST(0,EXTRACT(EPOCH FROM(CURRENT_TIMESTAMP-${published}))/86400)/${decay}::numeric)`;
      const eligible=viewer?qualifiedVoteSql(viewer,'r.owner','r.country'):'FALSE';
      const mine=viewer?`(SELECT value FROM votes mine WHERE mine.voter=${viewer}::uuid AND mine.target=r.id AND mine.created_at>${cutoff}::timestamptz AND ${eligible})`:'NULL';
      const premium=kind==='contractor'&&!options.organicOnly?"CASE WHEN EXISTS(SELECT 1 FROM records entitlement WHERE entitlement.kind='grant' AND entitlement.country=r.country AND entitlement.owner=r.owner AND (entitlement.data->>'valid_until')::timestamptz>CURRENT_TIMESTAMP AND COALESCE(entitlement.data->'capabilities','[]'::jsonb) ? 'top100' AND (COALESCE(entitlement.data->>'requires_base','false')<>'true' OR EXISTS(SELECT 1 FROM records base_access WHERE base_access.kind='grant' AND base_access.country=r.country AND base_access.owner=r.owner AND (base_access.data->>'valid_until')::timestamptz>CURRENT_TIMESTAMP AND COALESCE(base_access.data->'capabilities','[]'::jsonb) ? 'publish_profile'))) THEN 0 ELSE 1 END,":'';
      const order=ranking.sort==='new'?`${published} DESC,r.id ASC`:`${score} DESC,${likes} DESC,${published} DESC,r.id ASC`;
      const result=await this.db.query<{data:RecordData}>(`SELECT ${projection} || jsonb_build_object('likes',${likes},'dislikes',${dislikes},'organic_score',${score},'my_vote',${mine},'can_vote',${eligible}) AS data FROM records r
        LEFT JOIN(SELECT v.target,count(*) FILTER(WHERE v.value=1) AS likes,count(*) FILTER(WHERE v.value=-1) AS dislikes FROM votes v JOIN records target ON target.id=v.target
          WHERE target.kind=$1 AND target.country=$2 AND v.created_at>${cutoff}::timestamptz AND ${qualifiedVoteSql('v.voter','target.owner','target.country')} GROUP BY v.target)vcounts ON vcounts.target=r.id
        WHERE ${where.join(' AND ')} ORDER BY ${premium}${order} LIMIT ${bind(options.limit??100)}`,args);
      return result.rows.map(row=>row.data);
    }
    const limit=options.limit??101;const r=await this.db.query<{data:RecordData}>('SELECT '+projection+' AS data FROM records r WHERE '+where.join(' AND ')+(options.newestFirst?" ORDER BY COALESCE(data->>'created_at','') DESC,id DESC LIMIT ":' ORDER BY id LIMIT ')+bind(limit),args);return r.rows.map(r=>r.data);
  }
  async read(id:string):Promise<RecordData|undefined>{if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return undefined;return (await this.db.query<{data:RecordData}>('SELECT data FROM records WHERE id=$1',[id])).rows[0]?.data;}
  async get(id: string): Promise<RecordData | undefined> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return undefined;
    return (await this.db.query<{data: RecordData}>('SELECT data FROM records WHERE id=$1 FOR UPDATE', [id])).rows[0]?.data;
  }
  async put(data: RecordData,options:{skipContentCheck?:boolean}={}) {
    if(data.kind==='security_event'&&data.status!=='retention_minimized'&&!data.network_location)data={...data,network_location:{...networkLocation(data.ip),recorded_at:new Date().toISOString(),...(Date.parse(data.occurred_at??data.created_at)<Date.now()-60000?{historical_lookup:true}:{})}};
    const before=this.transitionHook&&this.transitionKinds?.has(data.kind)?await this.read(data.id):undefined;
    if(data.kind==='contractor'){
      const previous=await this.read(data.id);
      if(previous&&previous.version!==data.version){
        const snapshot={id:randomUUID(),kind:'contractor_edit_snapshot',owner:previous.owner,country:previous.country,version:1,created_at:new Date().toISOString(),source_id:previous.id,source_version:previous.version,content:editableContent(previous)};
        await this.db.query('INSERT INTO records(id,kind,owner,country,version,data) VALUES($1,$2,$3,$4,1,$5)',[snapshot.id,snapshot.kind,snapshot.owner,snapshot.country,JSON.stringify(snapshot)]);
        await this.db.query("DELETE FROM records WHERE kind='contractor_edit_snapshot' AND country=$1 AND owner=$2 AND data->>'source_id'=$3 AND (data->>'source_version')::integer<$4",[previous.country,previous.owner,previous.id,previous.version-20]);
      }
    }
    if(this.contentHook&&!options.skipContentCheck)await this.contentHook(data);
    await this.db.query('INSERT INTO records(id,kind,owner,country,version,data) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO UPDATE SET version=excluded.version,data=excluded.data', [data.id,data.kind,data.owner,data.country,data.version,JSON.stringify(data)]);
    if(this.transitionHook&&this.transitionKinds?.has(data.kind))await this.transitionHook(before,data);
    return data;
  }
  async close() { await this.db.close(); }
}
