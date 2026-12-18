"""Register lookup masks before any step receives inputs as environment variables."""
import json,os
from pathlib import Path
inputs=json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text()).get('inputs',{})
for name in ('account_phone','account_id'):
    value=inputs.get(name,'')
    if isinstance(value,str) and value:
        for item in dict.fromkeys((value,value.lstrip('+'))):
            encoded=item.replace('%','%25').replace('\r','%0D').replace('\n','%0A')
            print('::add-mask::'+encoded)
