import datetime as dt
import json
from pathlib import Path
import re
import openpyxl

downloads = Path.home() / 'Downloads'
maint = openpyxl.load_workbook(downloads/'ENGINE MAINTENANCE .xlsx', data_only=True, read_only=True)
order = openpyxl.load_workbook(downloads/'Vessel Quick Order Sheets.xlsx', data_only=True, read_only=True)
names = ['Northern Lights', 'Patriot', 'Adirondack III', 'Adirondack II']
models = [
    {'Main':'John Deere 6135AFM85', 'Port generator':'John Deere 4045TFM85', 'Starboard generator':'John Deere 4045DFM50'},
    {'Main':'John Deere 4045TFM75'},
    {'Main':'Nanni N4.80'},
    {'Main':'Volvo Penta D2-75'},
]
sections = {'PORT MAIN':'Port main', 'STARBOARD MAIN':'Starboard main', 'STAEBOARD MAIN':'Starboard main',
            'MAIN':'Main', 'PORT GENERATOR':'Port generator', 'STARBOARD GENERATOR':'Starboard generator'}
state = dict(vessels=[], assets=[], tasks=[], history=[])
def is_red(cell):
    color = cell.font.color if cell.value is not None and cell.font else None
    return color is not None and color.type == 'rgb' and color.rgb[-6:] == 'FF0000'

for i, (sheet, quick) in enumerate(zip(maint, order)):
    vessel = str(i)
    guide = [str(row[0]) for row in quick.iter_rows(min_row=2,max_row=70,max_col=1,values_only=True) if row[0]]
    state['vessels'].append(dict(id=vessel,name=names[i],reference=guide))
    assets = {}
    asset = None
    for row in sheet.iter_rows(min_row=4,max_row=100,max_col=30):
        name = row[0].value
        if not isinstance(name,str) or not name.strip():
            continue
        name = name.strip()
        if name in sections:
            label = sections[name]
            if label not in assets:
                model = models[i].get(label, models[i].get('Main','') if label.endswith('main') else '')
                asset = dict(id='a'+str(len(state['assets'])),vessel=vessel,name=label,
                             kind='Generator' if 'generator' in label else 'Engine',model=model,reading=None,readingDate='')
                assets[label] = asset
                state['assets'].append(asset)
            asset = assets[label]
            continue
        if not asset or name == 'Component':
            continue
        if name == 'Maintenance Performed':
            break
        interval = re.search(r'\(\s*(\d+)\s*Hrs\s*\)',name,re.I)
        title = re.sub(r'\s*\(\s*\d+\s*Hrs\s*\)','',name,flags=re.I).replace('Fiter','Filter').strip()
        task = dict(id='t'+str(len(state['tasks'])), vessel=vessel, asset=asset['id'],name=title,
                    days=None,hours=int(interval[1]) if interval else None,dueDate='',dueHours=None,
                    leadDays=14,leadHours=25,done=False,source=f'{sheet.title}!A{row[0].row}')
        state['tasks'].append(task)
        planned = []
        last_done = -1
        for col in range(1,len(row)-2,3):
            date_cell, hour_cell, action_cell = row[col:col+3]
            date = date_cell.value
            date = date.date().isoformat() if isinstance(date,dt.datetime) else ''
            hours = hour_cell.value
            hours = hours if type(hours) in (int,float) and hours >= 0 else None
            action = action_cell.value
            if is_red(hour_cell):
                if hours is not None:
                    planned.append((col,hours))
            elif date and (hours is not None or action):
                state['history'].append(dict(task=task['id'],vessel=vessel,asset=asset['id'],name=title,
                    date=date,hours=hours,action=str(action or ''),notes='',source=f'{sheet.title}!{date_cell.coordinate}'))
                last_done = col
        task['dueHours'] = next((h for col,h in planned if col>last_done),None)
print({key:len(value) for key,value in state.items()})
Path('work/seed.json').write_text(json.dumps(state,ensure_ascii=False).replace('<','\\u003c'))
