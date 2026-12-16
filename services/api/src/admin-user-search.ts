// PGlite and production can have different collations for Cyrillic.
export function adminUserSearch(query:string,phoneAccess:boolean,bind:(value:string)=>string){
  const normalized=query.trim().toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ');
  const term=bind('%'+normalized.replace(/[\\%_]/g,'\\$&')+'%');
  const fields=['display_name','city','status','verification','active_role','locale','roles','languages'];
  const profile=fields.map(key=>"data->>'"+key+"'").join(', ');
  const conditions=[
    `id::text ILIKE ${term}`,
    `translate(lower(concat_ws(' ', country, ${profile})), 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯӘҒҚҢӨҰҮҺІЎё', 'абвгдеежзийклмнопрстуфхцчшщъыьэюяәғқңөұүһіўе') LIKE ${term}`
  ];
  if(phoneAccess && /^[+\d\s().-]+$/.test(normalized)){
    const digits=normalized.replace(/\D/g,'');
    if(digits){
      const number=/^8\d{10}$/.test(digits)?'7'+digits.slice(1):digits;
      conditions.push(`regexp_replace(data->>'phone','[^0-9]','','g') LIKE ${bind('%'+number+'%')}`);
    }
  }
  return '('+conditions.join(' OR ')+')';
}
