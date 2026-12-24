#!/usr/bin/env python3
"""Точные позиции игроков карьеры, которых нет в базе карточек (украинская лига U:, заявки EXTRA X:) → поле ps в js/data/careerdb.js.
Источник — players.csv (Transfermarkt, релиз data-1/archive.zip), столбец sub_position. Для U: сверяем по номеру фото, иначе по году и цене;
для X: по клубу, году рождения и цене. Кого не нашли — позицию подбирает CareerEng.det по линии.
Запуск: python3 -I tools/data/career_pos.py <папка с tm/players.csv>"""
import csv, json, re, subprocess, sys, collections, os
S = sys.argv[1]; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); F = R + '/js/data/careerdb.js'
CODE = {'Goalkeeper': 'ВРТ', 'Centre-Back': 'ЦЗ', 'Left-Back': 'ЛЗ', 'Right-Back': 'ПЗ', 'Defensive Midfield': 'ЦОП', 'Central Midfield': 'ЦП', 'Attacking Midfield': 'ЦАП', 'Left Midfield': 'ЛП', 'Right Midfield': 'ПП', 'Left Winger': 'ЛФА', 'Right Winger': 'ПФА', 'Centre-Forward': 'ФРВ', 'Second Striker': 'ФРВ'}
LN = {'Goalkeeper': 'GK', 'Defender': 'DF', 'Midfield': 'MF', 'Attack': 'FW'}
T = [p for p in csv.DictReader(open(S + '/tm/players.csv', encoding='utf-8')) if p['sub_position'] in CODE and p['date_of_birth']]
ID = {p['player_id']: p for p in T}; BY = collections.defaultdict(list)
for p in T:
    if p['last_season'] >= '2024': BY[(p['date_of_birth'][:4], LN.get(p['position']), int(float(p['market_value_in_eur'] or 0)) // 1000)].append(p)
W = json.loads(subprocess.check_output(['node', '-e', f"const D=require({json.dumps(R + '/js/careerdata.js')}),B=require({json.dumps(F)});console.log(JSON.stringify(D.world([],B)[0].filter(p=>/^[UX]:/.test(p.k))))"]))
out, st = {}, collections.Counter(); club = collections.defaultdict(collections.Counter); cand = {}
for p in W:
    q = ID.get(str(p.get('ph') or ''))
    if q: out[p['k']] = CODE[q['sub_position']]; st[p['k'][0] + ' по номеру'] += 1; club[p['c']][q['current_club_id']] += 1; continue
    cand[p['k']] = (p, BY.get((str(p['y']), p['p'], p['v']), []) if p['v'] else [])
for p, c in cand.values():
    for i in {q['current_club_id'] for q in c}: club[p['c']][i] += 1
for k, (p, c) in cand.items():
    main = club[p['c']].most_common(1)[0][0] if club[p['c']] else ''; m = [q for q in c if q['current_club_id'] == main]
    if len({q['sub_position'] for q in m}) == 1: out[k] = CODE[m[0]['sub_position']]; st[k[0] + ' по клубу'] += 1
    else: st[k[0] + ' нет'] += 1
print(dict(st))
t = open(F, encoding='utf-8', newline='').read(); t = re.sub(r"  // ps[^\n]*\n  ps: [^\n]*\n", '', t)
g = collections.defaultdict(list)
for k, v in out.items(): g[v].append(k)
t = t.replace('const CAREER_DB = {\n', "const CAREER_DB = {\n  // ps — точные позиции: tools/data/career_pos.py\n  ps: " + json.dumps({c: '|'.join(x) for c, x in g.items()}, ensure_ascii=False) + ',\n', 1)
open(F, 'w', encoding='utf-8', newline='').write(t)
