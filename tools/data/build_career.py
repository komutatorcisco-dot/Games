#!/usr/bin/env python3
"""База карьеры тренера → js/data/careerdb.js: цены Transfermarkt и годы рождения к карточкам, составы украинской лиги.

Запуск: python3 -I tools/data/build_career.py <папка>, в папке:
  cards.json — [ключ, имя, рейтинг, позиция, клуб, лига, нация, год, латиница, номер EA] всех карточек (Cards.all() при включённых свежих фото: localStorage jx-fresh-faces=1, иначе полутора тысяч не хватает);
  vals.json  — { v: ключ → цена, млн €, b: ключ → год }: сопоставление с players.csv (Transfermarkt, релиз data-1/archive.zip)
               по дате рождения и имени, рейтинг и дата — из archive.1.zip (EA FC 27);
  wk/clubs.json — составы клубов из английской Википедии (7–19 сентября 2026) и русские имена, если есть; tm/players.csv, ea/players.csv.
Рейтинг тех, кого нет в EA, — обратный расчёт из цены и возраста той же кривой, что CareerEng.model.
"""
import csv, json, math, os, re, sys, unicodedata, collections
S = sys.argv[1]; D = json.load(open(S + '/cards.json')); V = json.load(open(S + '/vals.json')); K = json.load(open(S + '/wk/clubs.json'))
C = {c[0]: c for c in D['cards']}
NAMES = {'pol': 'Полесье', 'lnz': 'ЛНЗ', 'kar': 'Карпаты', 'kha': 'Харьков', 'zor': 'Заря', 'kol': 'Колос', 'buk': 'Буковина', 'kry': 'Кривбасс', 'obo': 'Оболонь', 'ver': 'Верес', 'epi': 'Эпицентр', 'chm': 'Черноморец', 'liv': 'Левый Берег', 'kud': 'Кудровка'}
model = lambda r, a: 1000 * math.exp(-10.55027 + .05564 * r + .0011831 * r * r + .23251 * a - .00672 * a * a)
def rate(v, a): return min(range(50, 86), key=lambda r: abs(math.log(model(r, min(40, max(16, a)))) - math.log(max(10, v))))
tr = str.maketrans({'ø': 'o', 'ł': 'l', 'đ': 'd', 'ı': 'i', 'ß': 'ss', 'æ': 'ae'})
# украинские имена в Википедии и Transfermarkt пишут по-разному: сводим к одному виду
def norm(s):
    s = unicodedata.normalize('NFKD', s.lower().translate(tr)).encode('ascii', 'ignore').decode()
    for a, b in (('hryhor', 'grygor'), ('zh', 'j'), ('kh', 'x'), ('h', 'g'), ('iy', 'y'), ('ii', 'y'), ('yi', 'y'), ('ij', 'y'), ('ie', 'e'), ('ye', 'e'), ('yu', 'u'), ('iu', 'u'), ('ya', 'a'), ('ia', 'a'), ('yo', 'o'), ('i', 'y'), ('w', 'v'), ("'", '')): s = s.replace(a, b)
    return [re.sub(r'(.)\1', r'\1', x) for x in re.sub(r'[^a-z ]', ' ', s).split()]
TM = [p for p in csv.DictReader(open(S + '/tm/players.csv', encoding='utf-8')) if p['last_season'] >= '2021' and p['date_of_birth']]
byl = collections.defaultdict(list)
for p in TM:
    n = norm(p['name'])
    if n: byl[n[-1]].append((n, p))
ea = collections.defaultdict(list)
E = {e['player_id']: e for e in csv.DictReader(open(S + '/ea/players.csv', encoding='utf-8'))}
for k, c in C.items():
    e = E.get(str(k[2:] if k.startswith('L:') else c[9])); n = norm((e['first_name'] + ' ' + e['last_name']) if e else c[8])
    if n: ea[n[-1]].append((n, k))
RUN = {'Vladyslav': 'Владислав', 'Oleksandr': 'Александр', 'Oleksiy': 'Алексей', 'Oleksii': 'Алексей', 'Mykola': 'Николай', 'Dmytro': 'Дмитрий', 'Andriy': 'Андрей', 'Andrii': 'Андрей', 'Serhiy': 'Сергей', 'Serhii': 'Сергей', 'Yevhen': 'Евгений', 'Yevheniy': 'Евгений', 'Yevhenii': 'Евгений', 'Mykhaylo': 'Михаил', 'Mykhailo': 'Михаил', 'Kyrylo': 'Кирилл', 'Kiril': 'Кирилл', 'Illya': 'Илья', 'Illia': 'Илья', 'Vitaliy': 'Виталий', 'Vitalii': 'Виталий', 'Bohdan': 'Богдан', 'Danylo': 'Даниил', 'Danyil': 'Даниил', 'Denys': 'Денис', 'Ihor': 'Игорь', 'Volodymyr': 'Владимир', 'Yuriy': 'Юрий', 'Yurii': 'Юрий', 'Valeriy': 'Валерий', 'Valerii': 'Валерий', 'Anatoliy': 'Анатолий', 'Hlib': 'Глеб', 'Artem': 'Артём', 'Nazar': 'Назар', 'Nazariy': 'Назарий', 'Pavlo': 'Павел', 'Petro': 'Пётр', 'Vasyl': 'Василий', 'Oleh': 'Олег', 'Heorhiy': 'Георгий', 'Hryhoriy': 'Григорий', 'Arseniy': 'Арсений', 'Arsen': 'Арсен', 'Ruslan': 'Руслан', 'Roman': 'Роман', 'Taras': 'Тарас', 'Maksym': 'Максим', 'Nikita': 'Никита', 'Mykyta': 'Никита', 'Kostyantyn': 'Константин', 'Ivan': 'Иван', 'Stanislav': 'Станислав', 'Yaroslav': 'Ярослав', 'Yehor': 'Егор', 'Eduard': 'Эдуард', 'Matviy': 'Матвей', 'Tymofiy': 'Тимофей', 'Zakhar': 'Захар', 'Rostyslav': 'Ростислав', 'Oleksandr-': 'Александр', 'Anton': 'Антон', 'Artur': 'Артур', 'Viktor': 'Виктор', 'Marko': 'Марко', 'Orest': 'Орест', 'Ostap': 'Остап', 'Maryan': 'Марьян', 'Vadym': 'Вадим', 'Timur': 'Тимур', 'Tymur': 'Тимур', 'Giorgi': 'Георгий', 'Mahomed': 'Магомед', 'Dmytro-': 'Дмитрий', 'Kyrylo-': 'Кирилл', 'Ihor-': 'Игорь', 'Moses': 'Мозес', 'Jerry': 'Джерри', 'Christian': 'Кристиан', 'Muhammed': 'Мухаммед', 'Chijioke': 'Чиджиоке', 'João': 'Жуан', 'José': 'Жозе', 'Luca': 'Лука', 'John': 'Джон', 'Prince': 'Принс', 'Jean': 'Жан'}
def lat(w):
    s = unicodedata.normalize('NFKD', w).encode('ascii', 'ignore').decode(); low = s.lower()
    for a, b in (('shch', 'щ'), ('zgh', 'зг'), ('kh', 'х'), ('ch', 'ч'), ('sh', 'ш'), ('zh', 'ж'), ('ts', 'ц'), ('yi', 'и'), ('iya', 'ия'), ('yy', 'ий'), ('iy', 'ий'), ('ii', 'ий'), ('ye', 'е'), ('ie', 'е'), ('ya', 'я'), ('ia', 'я'), ('yu', 'ю'), ('iu', 'ю'), ('yo', 'ё'), ('io', 'ио'), ('ph', 'ф'), ('th', 'т'), ('ck', 'к'), ('oo', 'у'), ('ou', 'у'), ('qu', 'к'), ('j', 'дж'), ('x', 'кс'), ('w', 'в')): low = low.replace(a, b)
    low = ''.join({'a': 'а', 'b': 'б', 'c': 'к', 'd': 'д', 'e': 'е', 'f': 'ф', 'g': 'г', 'h': 'г', 'i': 'и', 'k': 'к', 'l': 'л', 'm': 'м', 'n': 'н', 'o': 'о', 'p': 'п', 'q': 'к', 'r': 'р', 's': 'с', 't': 'т', 'u': 'у', 'v': 'в', 'y': 'и', 'z': 'з', "'": 'ь'}.get(ch, ch) for ch in low)
    low = re.sub(r'([а-я])skyи$', r'\1ский', low); low = re.sub(r'ски$', 'ский', low); low = re.sub(r'цки$', 'цкий', low); low = re.sub(r'([аеоуя])и$', r'\1й', low); low = re.sub(r'(?<=[аеоу])и(?=[бвгджзклмнпрстфхцчшщ])', 'й', low)
    return low[:1].upper() + low[1:]
def rus(en, link):
    if en in FIXN: return FIXN[en]
    r = K['ru'].get(link)
    if r:
        r = re.sub(r'\s*\(.*?\)', '', r)
        if ',' in r: f, n = [x.strip() for x in r.split(',', 1)]; return (n.split()[0] + ' ' + f).strip()
        return r
    w = en.replace('’', "'").split(); return ' '.join([RUN.get(w[0], lat(w[0]))] + ['-'.join(lat(y) for y in x.split('-')) for x in w[1:]])
# однофамильцы: у этих игроков в базе цен находится другой человек — берём оценку по уровню команды
NOPRICE = {'Wendell', 'Andrey Santos', 'Nazar Voloshyn'}
# имена, которые транслитерация портит
FIXN = dict(x.split('=') for x in """Yevhen Volynets=Евгений Волынец|Lindon Emërllahu=Линдон Эмерлаху|Oleksandr Andriyevskyi=Александр Андриевский|Andrusw Araujo=Андрус Араухо|Oleh Fedor=Олег Федор|João Vialle=Жуан Виалле|Artur Mykytyshyn=Артур Микитишин|Ajdi Dajko=Айди Дайко|Muharrem Jashari=Мухаррем Яшари|Denys Kuzyk=Денис Кузык|Roman Didyk=Роман Дидык|Bohdan Slyubyk=Богдан Слюбик|Papa Ndiaga Yade=Папа Ндьяга Яде|Cody David=Коди Давид|Talles Brener=Таллес Бренер|Mark Assinor=Марк Ассинор
Mykola Kyrychok=Николай Кирычок|Joseph Séry=Жозеф Сери|Moha Moukhliss=Моха Мухлис|Eriki=Эрики|Marko Sapuha=Марко Сапуга|Bruno Iglesias=Бруно Иглесиас|Yuriy Kokodynyak=Юрий Кокодыняк|Anton Zhylkin=Антон Жилкин|Xeber Alkain=Шебер Алькаин|Joaquinete=Жоакинете|Roman Mysak=Роман Мысак|Yuriy-Volodymyr Hereta=Юрий Герета|Fellipe Vieira=Феллипе Виейра|Iván Calero=Иван Калеро
Ivan Kalyuzhnyi=Иван Калюжный|Rafael Profini=Рафаэл Профини|Baton Zabërgja=Батон Забергья|Oleksandr Yatsyk=Александр Яцык|Sebastián Castillo=Себастьян Кастильо|Yevhen Pavlyuk=Евгений Павлюк|Peter Itodo=Питер Итодо|Ermir Rashica=Эрмир Рашица|Cauan Baptistella=Кауан Баптистелла
Gabriel Eskinja=Габриэль Эскинья|Andrija Janjić=Андрия Янич|Dejan Popara=Деян Попара|Gerson Rodrigues=Жерсон Родригеш|Kyrylo Dryshlyuk=Кирилл Дрышлюк|Juninho=Жуниньо|Fedir Zadorozhnyi=Фёдор Задорожный|Jakov Bašić=Яков Башич|Vladyslav Rybak=Владислав Рыбак|Domagoj Jelavić=Домагой Елавич|Pylyp Budkivskyi=Пилип Будковский|Artem Macheliuk=Артём Мачелюк|Ítalo Henrique=Итало Энрике|Jordan=Жордан|Sallieu Bah=Саллиу Ба
Elias Telles=Элиас Теллес|Andriy Ponyedyelnik=Андрей Понедельник|Ardit Tahiri=Ардит Тахири|Andriy Tsurikov=Андрей Цуриков|Vitaliy Katrych=Виталий Катрич|Vladyslav Shershen=Владислав Шершень|Daniil Khrypchuk=Даниил Хрипчук|Daniil Denysenko=Даниил Денисенко|Irgi Kasalla=Ирги Касалла|Arinaldo Rrapaj=Ариналдо Рапай|Ibrahim Kane=Ибрагим Кане
Mykyta Bezuhlyi=Никита Безуглый|Vladyslav Pryimak=Владислав Приймак|Renat Dadaşov=Ренат Дадашов|Yevhen Pidlepenets=Евгений Пидлепенец|Fedir Babak=Фёдор Бабак|Edwin Odinaka=Эдвин Одинака|Arseniy Kilyevyi=Арсений Килевой|Andriy Busko=Андрей Бусько|Daniil Vashchenko=Даниил Ващенко|Mihael Klepač=Михаэль Клепач|Oleh Ilyin=Олег Ильин|Vadym Vitenchuk=Вадим Витенчук
Oleksandr Kemkin=Александр Кемкин|Joseph Jones=Джозеф Джонс|Vyacheslav Kulbachuk=Вячеслав Кульбачук|Denys Pidhurskyi=Денис Пидгурский|Yackson Rivas=Яксон Ривас|Shakeone Satchwell=Шакеон Сэтчуэлл|Giovany Herbert=Жовани Эрбер|Cyprian Kachwele=Киприан Качвеле|Assane Seck=Ассан Сек|Thiago Borges=Тиаго Боржес|João Machado=Жуан Машаду|Santiago Cuiza=Сантьяго Куиса|Volodymyr Mulyk=Владимир Мулык|Dmytro Hodya=Дмитрий Годя
Denys Ustymenko=Денис Устименко|Pavlo Polehenko=Павел Полегенко|Roman Volokhatyi=Роман Волохатый|Andriy Lomnytskyi=Андрей Ломницкий|Kai Cipot=Кай Ципот|Semen Vovchenko=Семён Вовченко|Fabrício Yan=Фабрисио Ян|Nathanael Blair=Натанаэль Блэр|Wesley Pomba=Уэсли Помба|Mykhaylo Protasevych=Михаил Протасевич|André Gonçalves=Андре Гонсалвеш|Alagie Wally=Алагие Валли|Guilherme Bahia=Гильерме Баия|Danyil Checher=Даниил Чечер
Jon Ceberio=Йон Себерио|Serjan Repaj=Серьян Репай|Raúl Tavares=Раул Тавареш|Maksym Yevpak=Максим Евпак|Vadym Sydun=Вадим Сидун|Daniel Rueda Bodega=Даниэль Руэда|Valeriy Luchkevych=Валерий Лучкевич|Carlos Rojas=Карлос Рохас|Nil Coch=Ниль Кох|Oleh Bilyk=Олег Билык
Valeriy Samar=Валерий Самар|Sidnney=Сиднней|Wendell=Венделл|Diego Andradina=Диего Андрадина|Illya Kvasnytsya=Илья Квасница|Séverin Tatolna=Северин Татольна|Ernest Astakhov=Эрнест Астахов|Nicholas Osei Bonsu=Николас Осей Бонсу|Andriy Yakymiv=Андрей Якимив|Oleksandr Domoleha=Александр Домолега
Yevheniy Smyrnyi=Евгений Смирный|Reynaldiño Verley=Рейналдиньо Верлей|Kaya Makosso=Кая Макоссо|Raymond Owusu=Рэймонд Овусу|Victor Adeoye=Виктор Адеойе|Matías Rosales=Матиас Росалес|Isiaka Saheed Abdulazeez=Исиака Абдулазиз|Dmytro Semenov=Дмитрий Семёнов|Kyrylo Siheyev=Кирилл Сигеев|Serhiy Sten=Сергей Стень|Kostyantyn Bychek=Константин Бычек|Maksym Melnychuk=Максим Мельничук""".replace('\n', '|').split('|'))
LINE = {'Goalkeeper': 'GK', 'Defender': 'DF', 'Midfield': 'MF', 'Attack': 'FW'}
def pick(cands, n, need=1.5):
    best = None; bs = 0
    for m, x in cands:
        s = len(set(m) & set(n)) + (.6 if m[0][:4] == n[0][:4] else 0) + (.3 if m[0][:1] == n[0][:1] else -.6)
        if s > bs: bs, best = s, x
    return best if bs >= need else None
PH = {}
ukr, mv, stat = {}, {}, collections.Counter()
for id_, t in NAMES.items():
    rows = []; raw = []
    for no, pos, nat, en, link, loan, *own in K['c'][id_]['pl']:  # own — готовое русское имя и запасной рейтинг
        n = norm(en)
        if not n: continue
        k = pick([x for x in ea.get(n[-1], []) if C[x[1]][6] == 'Украина'], n)  # чужих однофамильцев не берём
        if k and C[k][5] not in ('АПЛ', 'Ла Лига', 'Серия А', 'Бундеслига', 'Лига 1'): mv[k] = [t, 1 if loan else 0]; stat['из базы'] += 1; continue
        B = byl.get(n[-1], []); p = None if en in NOPRICE else pick([x for x in B if x[1]['current_club_domestic_competition_id'] == 'UKR1'], n, 1.2) or (pick(B, n, 2.5) if len(n) > 1 else None); v = float(p['market_value_in_eur'] or 0) / 1000 if p else 0; y = int(p['date_of_birth'][:4]) if p else 0
        stat['цена' if v else 'без цены'] += 1
        raw.append([int(no) if no.isdigit() else 0, own[0] if own else rus(en, link), LINE.get(p['position']) if p and p['position'] in LINE else (pos[:2] if pos[:2] in ('GK', 'DF', 'MF', 'FW') else 'MF'), v, y, 1 if loan else 0, own[1] if own else 0, int(p['player_id']) if p and 'default' not in p['image_url'] else 0]); PH[p['player_id'] if p else 0] = p['image_url'] if p else ''
    med = sorted(rate(x[3], 2026 - x[4]) for x in raw if x[3]); med = med[len(med) // 2] if med else 60
    for no, nm, l, v, y, ln, own, ph in raw:
        r = rate(v, 2026 - y) if v and y else own or med - 3
        rows.append([no, nm, l, max(54, min(74, r)), y or 2002, round(v), ln, ph if os.path.exists(f'img/career/{ph}.webp') else 0])
    ukr[t] = rows; top = sorted((x[3] for x in rows), reverse=True)[:11]; print(t, len(rows), 'сила', round(sum(top) / max(1, len(top)), 1), ', '.join(f'{x[1]} {x[3]}' for x in sorted(rows, key=lambda x: -x[3])[:7]))
print(stat, 'перешли из базы:', {C[k][1]: v[0] for k, v in mv.items()})
# ключ:цена в тыс.:год (год — только если его нет в карточке)
out = []
for k, c in C.items():
    v = round(V['v'].get(k, 0) * 1000); y = 0 if k.startswith('L:') else c[7] or V['b'].get(k, 0)  # у карточек L: год есть в самой базе игры
    if v or y: out.append(k + ':' + (str(v) if v else '') + (f':{y}' if y else ''))
open('js/data/careerdb.js', 'w', encoding='utf-8').write("// Карьера тренера: цены Transfermarkt (тыс. €) и составы украинской лиги. Сборка: tools/data/build_career.py — руками не править.\n'use strict';\nconst CAREER_DB = {\n  v: " + json.dumps('|'.join(out), ensure_ascii=False) + ",\n  mv: " + json.dumps(mv, ensure_ascii=False) + ",\n  // клуб: [номер, имя, линия, рейтинг, год рождения, цена в тыс. € (0 — нет), аренда, фото img/career/<номер>.webp]\n  ukr: {\n" + ''.join('    ' + json.dumps(t, ensure_ascii=False) + ': ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + ',\n' for t, r in ukr.items()) + '  },\n};\nif (typeof module !== \'undefined\') module.exports = CAREER_DB;\n')

# адреса портретов — для загрузки в img/career
json.dump({k: u for k, u in PH.items() if u and 'default' not in u}, open(S + '/photos.json', 'w'))
