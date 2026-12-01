"""Targeted read-only pricing metadata. No tokens, bank keys, card data or documents."""
import json,re,subprocess,sys
from pathlib import Path
phone=sys.argv[1]
if not re.fullmatch(r'\+[0-9]{8,15}',phone):raise SystemExit('Invalid E.164 phone')
root=Path('/opt/joba/current').resolve()
compose=['docker','compose','--env-file','/etc/joba/production.env','-f',str(root/'infra/production/compose.yaml')]
sql="""WITH target AS (SELECT r.id,r.country,r.data FROM records r WHERE r.kind='user' AND (r.data->>'phone'='%s' OR r.id IN(SELECT user_id FROM credentials WHERE phone='%s')))
SELECT json_build_object('read_only',true,'accounts',(SELECT coalesce(json_agg(json_build_object('id',id,'country',country,'active_role',data->>'active_role','roles',data->'roles','status',data->>'status')),'[]') FROM target),
'catalogs',(SELECT coalesce(json_agg(json_build_object('country',r.country,'version',r.version,'prices',r.data->'prices')),'[]') FROM records r WHERE kind='subscription_catalog' AND country IN(SELECT country FROM target)),
'billing',(SELECT coalesce(json_agg(json_build_object('kind',r.kind,'id',r.id,'created_at',r.data->>'created_at','status',r.data->>'status','provider',r.data->>'provider','expires_at',r.data->>'expires_at','plan',r.data->>'plan','amount_minor',r.data->'amount_minor','currency',r.data->>'currency','price',r.data->'price_snapshot','offer',r.data->'offer','valid_until',r.data->>'valid_until','bank_amount_minor',r.data->'bank_amount_minor','bank_currency',r.data->>'bank_currency','paid_at',r.data->>'paid_at')),'[]') FROM records r WHERE r.owner IN(SELECT id::text FROM target) AND kind IN('subscription','checkout_quote','bank_checkout','payment_transaction')));"""%(phone,phone)
p=subprocess.run(compose+['exec','-T','database','psql','-U','joba','-d','joba','-At','-c',sql],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,check=True)
value=json.loads(p.stdout)
# Quote snapshots contain prices/product metadata only, not customer or terminal secrets.
print(json.dumps(value,ensure_ascii=False))
