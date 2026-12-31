#!/usr/bin/env python3
"""Настоящие воспитанники академий для карьеры → js/data/careeryouth.js.

Запуск: python3 -I tools/data/build_youth.py <папка Википедии> <папка Wikidata> <world.json> <build_low.py> <папка укр. Википедии> <players.json>
  Википедия (CC BY-SA): вики-текст страниц академий, вторых команд и составов юношеских турниров, ответы API query/revisions;
  Wikidata (CC0): csv p,dob,e,r,u,pos,nat,clubs; world.json — кто уже есть в игре: {p: [[имя, год, страна, клуб]], c: [[клуб, лига, дивизион, сила]]}.
Берём имя, позицию, год, страну и клуб. Кто моложе 2011 года рождения — не берём; 2010–2011 — только тех, кого официально вызывали в сборную.
"""
import csv, glob, json, re, sys, unicodedata, collections
wp, wd, world, low, uk, pj = sys.argv[1:7]
src = open(low, encoding='utf8').read(); NS = {}; a, b = src.index('# ---- транслитерация'), src.index('rows = []')
# NFKD раскладывает «й» и «ё» и теряет их: прячем на время разбора
body = src[a:b].replace("w = ''.join(c for c in unicodedata.normalize('NFKD', w)", "w = ''.join(c for c in unicodedata.normalize('NFKD', w.replace('й', '\x01').replace('ё', '\x02'))").replace("w = ''.join(SINGLE.get(c, c) for c in w)", "w = ''.join(SINGLE.get(c, c) for c in w).replace('\x01', 'й').replace('\x02', 'ё')")
exec('import re, unicodedata\n' + body, NS); translit = NS['translit']
W = json.load(open(world, encoding='utf8')); LG = {c[0]: c[1] for c in W['c']}
nrm = lambda s: ''.join(c for c in unicodedata.normalize('NFKD', s.lower().replace('ø', 'o').replace('ł', 'l').replace('đ', 'd')) if c.isalnum())
def ck(s):
    s = re.sub(r"\b(f\.?c\.?|a\.?f\.?c\.?|c\.?f\.?|s\.?c\.?|a\.?c\.?|c\.?d\.?|u\.?d\.?|s\.?l\.?|r\.?c\.?d?\.?|s\.?s\.?c?\.?|a\.?s\.?|ss|sv|vfb|vfl|tsg|rsc|krc|kaa|k\.?v\.?|ogc|losc|sd|ca|us|bc|bsc|fsv|bv|cfc|aj|ea|ud|kvc|fk|ksc|club|1\.|\d{4}|0[45]|96)(?=\s|$)", ' ', s.lower())
    s = re.sub(r"\b(u-?\d\d|under-?\d\d.*|ii|b|c|u23|reserves?.*|academy|youth.*|junior.*|\(.*\)|atl[eè]tic$|primavera)(?=\s|$)", ' ', s); return nrm(s)
E2R = {}
for line in '''Полесье:Polissya Zhytomyr,Polissia Zhytomyr|Харьков:Metalist 1925 Kharkiv,Metalist 1925,Kharkiv|ЛНЗ:LNZ Cherkasy|Динамо Киев:Dynamo Kyiv,Dynamo Kiev,Dynamo-2 Kyiv|Шахтёр:Shakhtar Donetsk|Заря:Zorya Luhansk|Буковина:Bukovyna Chernivtsi|Карпаты:Karpaty Lviv,Karpaty|Колос:Kolos Kovalivka|Верес:Veres Rivne|Оболонь:Obolon Kyiv|Эпицентр:Epitsentr Kamianets-Podilskyi,Epicentr|Черноморец:Chornomorets Odesa|Левый Берег:Livyi Bereh Kyiv|Кудровка:Kudrivka|Кривбасс:Kryvbas Kryvyi Rih|Александрия:Oleksandriya|Ингулец:Inhulets Petrove|Металлист:Metalist Kharkiv|Виктория Сумы:Viktoriya Sumy|Нива Тернополь:Nyva Ternopil|Прикарпатье:Prykarpattia Ivano-Frankivsk
Халл Сити:Hull City|Астон Вилла:Aston Villa|Манчестер Юнайтед:Manchester United|Тоттенхэм:Tottenham Hotspur,Tottenham|Брентфорд:Brentford|Сандерленд:Sunderland|Ливерпуль:Liverpool|Брайтон:Brighton & Hove Albion,Brighton|Манчестер Сити:Manchester City,Manchester City EDS|Ковентри:Coventry City|Борнмут:Bournemouth|Лидс:Leeds United|Челси:Chelsea|Ипсвич:Ipswich Town|Кристал Пэлас:Crystal Palace|Ньюкасл:Newcastle United|Ноттингем Форест:Nottingham Forest|Фулхэм:Fulham|Эвертон:Everton|Арсенал:Arsenal|Сток Сити:Stoke City|Портсмут:Portsmouth|Блэкберн:Blackburn Rovers|Кардифф:Cardiff City|Линкольн:Lincoln City|Норвич:Norwich City|КПР:Queens Park Rangers|Чарльтон:Charlton Athletic|Миллуолл:Millwall|Болтон:Bolton Wanderers|Бристоль Сити:Bristol City|Рексем:Wrexham|Вест Бромвич:West Bromwich Albion|Дерби Каунти:Derby County|Уотфорд:Watford|Престон:Preston North End|Мидлсбро:Middlesbrough|Суонси:Swansea City|Бернли:Burnley|Шеффилд Юнайтед:Sheffield United
Расинг Сантандер:Racing de Santander,Racing Santander,Rayo Cantabria|Депортиво:Deportivo La Coruña,Deportivo de La Coruña,Deportivo Fabril|Малага:Málaga,Atlético Malagueño|Эльче:Elche,Elche Ilicitano|Алавес:Alavés,Deportivo Alavés|Леванте:Levante,Atlético Levante|Атлетико:Atlético Madrid,Atlético Madrileño,Atlético de Madrid|Хетафе:Getafe|Валенсия:Valencia,Valencia Mestalla|Райо Вальекано:Rayo Vallecano|Барселона:Barcelona,Barcelona Atlètic|Реал Мадрид:Real Madrid,Real Madrid Castilla|Севилья:Sevilla,Sevilla Atlético|Атлетик Бильбао:Athletic Bilbao,Bilbao Athletic,Athletic,CD Basconia|Осасуна:Osasuna,Atlético Osasuna|Реал Сосьедад:Real Sociedad|Эспаньол:Espanyol|Вильярреал:Villarreal|Бетис:Real Betis,Betis,Betis Deportivo,Real Betis Deportivo|Сельта:Celta de Vigo,Celta Vigo,Celta,Celta Fortuna|Вальядолид:Real Valladolid,Valladolid|Эйбар:Eibar|Спортинг Хихон:Sporting de Gijón,Sporting Gijón|Кадис:Cádiz|Бургос:Burgos|Тенерифе:Tenerife|Альбасете:Albacete,Albacete Balompié|Леганес:Leganés|Кастельон:Castellón|Гранада:Granada,Recreativo Granada|Жирона:Girona|Лас-Пальмас:Las Palmas,Las Palmas Atlético|Реал Овьедо:Real Oviedo,Oviedo,Real Oviedo Vetusta|Альмерия:Almería|Сабадель:Sabadell|Мальорка:Mallorca
Фрозиноне:Frosinone|Лечче:Lecce|Сассуоло:Sassuolo|Венеция:Venezia|Кальяри:Cagliari|Монца:Monza|Торино:Torino|Дженоа:Genoa|Удинезе:Udinese|Парма:Parma|Лацио:Lazio|Комо:Como|Наполи:Napoli|Милан:Milan,AC Milan,Milan Futuro|Интер:Inter Milan,Inter,Internazionale,Inter Milan U23|Болонья:Bologna|Фиорентина:Fiorentina|Ювентус:Juventus,Juventus Next Gen|Аталанта:Atalanta,Atalanta U23|Рома:Roma|Эмполи:Empoli|Чезена:Cesena|Модена:Modena|Кремонезе:Cremonese|Пиза:Pisa|Сампдория:Sampdoria|Верона:Hellas Verona,Verona|Зюйдтироль:Südtirol|Беневенто:Benevento|Падова:Padova|Асколи:Ascoli|Катандзаро:Catanzaro
Падерборн:SC Paderborn 07,Paderborn|Шальке:Schalke 04,Schalke|Вердер:Werder Bremen|Боруссия Дортмунд:Borussia Dortmund|Кёльн:1. FC Köln,Köln|Гамбург:Hamburger SV,Hamburger|Айнтрахт:Eintracht Frankfurt|Хоффенхайм:TSG Hoffenheim,1899 Hoffenheim,Hoffenheim|Аугсбург:Augsburg|РБ Лейпциг:RB Leipzig,RB Leipzig affiliated teams|Штутгарт:VfB Stuttgart|Унион Берлин:Union Berlin|Боруссия Мёнхенгладбах:Borussia Mönchengladbach|Байер:Bayer Leverkusen,Bayer 04 Leverkusen|Майнц:Mainz 05,Mainz|Бавария:Bayern Munich|Фрайбург:SC Freiburg|Хольштайн Киль:Holstein Kiel|Санкт-Паули:St. Pauli|Герта:Hertha BSC,Hertha|Бохум:VfL Bochum|Нюрнберг:1. FC Nürnberg,Nürnberg|Фортуна Дюссельдорф:Fortuna Düsseldorf|Дармштадт:Darmstadt 98|Гройтер Фюрт:Greuther Fürth|Ганновер:Hannover 96,Hannover|Кайзерслаутерн:1. FC Kaiserslautern|Вольфсбург:VfL Wolfsburg|Карлсруэ:Karlsruher SC,Karlsruher|Хайденхайм:Heidenheim|Арминия:Arminia Bielefeld|Динамо Дрезден:Dynamo Dresden|Магдебург:Magdeburg|Айнтрахт Брауншвейг:Eintracht Braunschweig|Энерги Котбус:Energie Cottbus
Ле-Ман:Le Mans|Труа:Troyes|Тулуза:Toulouse|Осер:Auxerre|Гавр:Le Havre|Страсбург:Strasbourg,Strasbourg Alsace|Лион:Lyon,Olympique Lyonnais|Лорьян:Lorient|Анже:Angers|Ницца:Nice|Брест:Brest,Stade Brestois 29,Stade Brestois|Монако:Monaco|Лилль:Lille|Марсель:Marseille,Olympique de Marseille|Пари ФК:Paris FC|Ланс:Lens|ПСЖ:Paris Saint-Germain|Ренн:Rennes,Stade Rennais|Мец:Metz|По:Pau|Анси:Annecy|Реймс:Reims,Stade de Reims|Ред Стар:Red Star|Генгам:Guingamp|Монпелье:Montpellier|Родез:Rodez|Лаваль:Laval,Stade Lavallois|Нант:Nantes
Риу Аве:Rio Ave|Каза Пия:Casa Pia|Насьональ:Nacional|Жил Висенте:Gil Vicente|Арока:Arouca|Санта-Клара:Santa Clara|Эшторил:Estoril|Алверка:Alverca|Витория Гимарайнш:Vitória de Guimarães,Vitória Guimarães,Vitória S.C.,Vitória|Эштрела Амадора:Estrela da Amadora|Фамаликан:Famalicão|Маритиму:Marítimo|Академику Визеу:Académico de Viseu|Морейренсе:Moreirense|Бенфика:Benfica|Спортинг:Sporting CP,Sporting|Брага:Braga|Порту:Porto
Утрехт:Utrecht,Jong Utrecht|Фортуна Ситтард:Fortuna Sittard|Херенвен:Heerenveen|Спарта Роттердам:Sparta Rotterdam|НЕК Неймеген:NEC,N.E.C.,NEC Nijmegen|Гоу Эхед Иглз:Go Ahead Eagles|Гронинген:Groningen|Эксельсиор:Excelsior|АЗ Алкмаар:AZ,AZ Alkmaar,Jong AZ|Твенте:Twente|Зволле:PEC Zwolle|Виллем II:Willem II|АДО Ден Хааг:ADO Den Haag|Телстар:Telstar|Аякс:Ajax,Jong Ajax|ПСВ:PSV Eindhoven,PSV,Jong PSV|Фейеноорд:Feyenoord
Вестерло:Westerlo|Стандард Льеж:Standard Liège|Зюлте-Варегем:Zulte Waregem|Гент:Gent,Jong Gent|Кортрейк:Kortrijk|Юнион Сент-Жилуаз:Union Saint-Gilloise|Серкль Брюгге:Cercle Brugge|Мехелен:Mechelen|Лёвен:OH Leuven,Oud-Heverlee Leuven|Антверпен:Antwerp,Royal Antwerp|Андерлехт:Anderlecht,RSCA Futures|Синт-Трёйден:Sint-Truiden|Генк:Genk,Jong Genk|Шарлеруа:Charleroi|Брюгге:Club Brugge,Club NXT|Васланд-Беверен:Beveren|Ломмел:Lommel'''.replace('\n', '|').split('|'):
    ru, en = line.split(':')
    if ru not in LG: print('нет клуба', ru); continue
    for e in en.split(','): E2R[nrm(e)] = E2R[ck(e)] = ru
E2R.pop('', None)
club = lambda s: E2R.get(nrm(s)) or E2R.get(ck(s)) or E2R.get(nrm(re.sub(r'\b[A-Z]{2}\b|F\.C\.', '', s)))
NAT = dict(x.split(':') for x in 'ENG:Англия:England|ESP:Испания:Spain|GER:Германия:Germany|FRA:Франция:France|ITA:Италия:Italy|POR:Португалия:Portugal|NED:Нидерланды:Netherlands|BEL:Бельгия:Belgium|UKR:Украина:Ukraine|SCO:Шотландия:Scotland|WAL:Уэльс:Wales|IRL:Ирландия:Republic of Ireland|NIR:Северная Ирландия:Northern Ireland|USA:США:United States|BRA:Бразилия:Brazil|ARG:Аргентина:Argentina|URU:Уругвай:Uruguay|COL:Колумбия:Colombia|ECU:Эквадор:Ecuador|PAR:Парагвай:Paraguay|CHI:Чили:Chile|PER:Перу:Peru|BOL:Боливия:Bolivia|VEN:Венесуэла:Venezuela|MEX:Мексика:Mexico|CAN:Канада:Canada|JPN:Япония:Japan|KOR:Южная Корея:South Korea|AUS:Австралия:Australia|NZL:Новая Зеландия:New Zealand|MAR:Марокко:Morocco|SEN:Сенегал:Senegal|MLI:Мали:Mali|CIV:Кот-д’Ивуар:Ivory Coast|NGA:Нигерия:Nigeria|GHA:Гана:Ghana|CMR:Камерун:Cameroon|EGY:Египет:Egypt|TUN:Тунис:Tunisia|ALG:Алжир:Algeria|RSA:ЮАР:South Africa|BFA:Буркина-Фасо:Burkina Faso|ZAM:Замбия:Zambia|GAM:Гамбия:Gambia|GUI:Гвинея:Guinea|COD:ДР Конго:DR Congo|CGO:Конго:Congo|ANG:Ангола:Angola|GNB:Гвинея-Бисау:Guinea-Bissau|CPV:Кабо-Верде:Cape Verde|TUR:Турция:Turkey|CRO:Хорватия:Croatia|SRB:Сербия:Serbia|BIH:Босния и Герцеговина:Bosnia and Herzegovina|SVN:Словения:Slovenia|SVK:Словакия:Slovakia|CZE:Чехия:Czech Republic|POL:Польша:Poland|AUT:Австрия:Austria|SUI:Швейцария:Switzerland|DEN:Дания:Denmark|SWE:Швеция:Sweden|NOR:Норвегия:Norway|FIN:Финляндия:Finland|ISL:Исландия:Iceland|HUN:Венгрия:Hungary|ROU:Румыния:Romania|ROM:Румыния:Romania|BUL:Болгария:Bulgaria|GRE:Греция:Greece|ALB:Албания:Albania|KVX:Косово:Kosovo|KOS:Косово:Kosovo|MKD:Северная Македония:North Macedonia|MNE:Черногория:Montenegro|GEO:Грузия:Georgia|ARM:Армения:Armenia|ISR:Израиль:Israel|JAM:Ямайка:Jamaica|CRC:Коста-Рика:Costa Rica|PAN:Панама:Panama|HON:Гондурас:Honduras|UZB:Узбекистан:Uzbekistan|IRN:Иран:Iran|KSA:Саудовская Аравия:Saudi Arabia|LUX:Люксембург:Luxembourg|GAB:Габон:Gabon|TOG:Того:Togo|BEN:Бенин:Benin|SLE:Сьерра-Леоне:Sierra Leone|ZIM:Зимбабве:Zimbabwe|SUR:Суринам:Suriname|LTU:Литва:Lithuania|LVA:Латвия:Latvia|EST:Эстония:Estonia|CYP:Кипр:Cyprus|MDA:Молдавия:Moldova|BLR:Беларусь:Belarus'.replace(':', '\x00', 0).split('|') for x in [x.split(':')[0] + ':' + x.split(':')[1]])
EN = {}
for x in re.search(r"'(ENG:.*?)'\.replace", open(__file__, encoding='utf8').read()).group(1).split('|'):
    a, b, c = x.split(':'); EN[c] = b
EN.update({'United Kingdom': 'Англия', 'Kingdom of the Netherlands': 'Нидерланды', 'Kingdom of Denmark': 'Дания', "Côte d'Ivoire": 'Кот-д’Ивуар', 'Czechia': 'Чехия', 'Türkiye': 'Турция', 'United States of America': 'США'})
R2E = {b: a for a, b in reversed(list(EN.items()))}; HOME = {'epl': 'Англия', 'lal': 'Испания', 'ser': 'Италия', 'bun': 'Германия', 'li1': 'Франция', 'por': 'Португалия', 'ned': 'Нидерланды', 'bel': 'Бельгия', 'ukr': 'Украина'}
def link(s):
    s = re.sub(r'<ref.*?(/>|</ref>)|<!--.*?-->', '', s); s = re.sub(r'\{\{sortname\|([^|}]*)\|([^|}]*)[^}]*\}\}', r'\1 \2', s, flags=re.I); s = re.sub(r'\[\[([^\]|]*)\|([^\]]*)\]\]', r'\2', s); s = re.sub(r'\[\[([^\]]*)\]\]', r'\1', s); s = re.sub(r'\{\{.*?\}\}', '', s); return re.sub(r"\s*\(.*?\)|'''?|\s+", ' ', s).strip()
# частые имена: по правилам чтения они выходят криво
FN = dict(x.split(':') for x in 'cole:Коул|charlie:Чарли|harrison:Харрисон|james:Джеймс|luke:Люк|jake:Джейк|jack:Джек|george:Джордж|michael:Майкл|joshua:Джошуа|ryan:Райан|tyler:Тайлер|dylan:Дилан|kyle:Кайл|louis:Луис|lewis:Льюис|ethan:Итан|jayden:Джейден|alfie:Алфи|archie:Арчи|freddie:Фредди|frankie:Фрэнки|reece:Рис|rhys:Рис|sean:Шон|owen:Оуэн|noah:Ноа|elijah:Элайджа|isaac:Айзек|jacob:Джейкоб|caleb:Калеб|kai:Кай|theo:Тео|leo:Лео|joe:Джо|zach:Зак|zak:Зак|jamie:Джейми|harry:Гарри|henry:Генри|oliver:Оливер|ollie:Олли|william:Уильям|will:Уилл|matthew:Мэттью|nathan:Нейтан|samuel:Сэмюэл|daniel:Дэниел|thomas:Томас|toby:Тоби|callum:Каллум|cameron:Кэмерон|connor:Коннор|andrew:Эндрю|ashley:Эшли|benjamin:Бенджамин|billy:Билли|bobby:Бобби|bradley:Брэдли|brandon:Брэндон|finley:Финли|finlay:Финли|gabriel:Габриэл|harvey:Харви|jason:Джейсон|jay:Джей|jeremy:Джереми|jordan:Джордан|joseph:Джозеф|josh:Джош|justin:Джастин|kieran:Киран|kian:Киан|mason:Мейсон|myles:Майлз|miles:Майлз|nathaniel:Натаниэл|patrick:Патрик|paul:Пол|peter:Питер|riley:Райли|ronnie:Ронни|rory:Рори|sam:Сэм|sebastian:Себастьян|stanley:Стэнли|teddy:Тедди|tom:Том|tommy:Томми|tyrese:Тайриз|dominic:Доминик|david:Дэвид|john:Джон|calvin:Келвин|sol:Сол|charles:Чарльз|christopher:Кристофер|anthony:Энтони|jaden:Джейден|jude:Джуд|luca:Лука|leon:Леон|shea:Шей|zane:Зейн|blake:Блейк|chase:Чейз|dante:Данте|jesse:Джесси|louie:Луи|robbie:Робби|scott:Скотт|stephen:Стивен|steven:Стивен|ty:Тай|wesley:Уэсли|evan:Эван|aidan:Эйдан|aiden:Эйден'.split('|'))
SN = dict(x.split(':') for x in 'brown:Браун|smith:Смит|jones:Джонс|white:Уайт|wright:Райт|taylor:Тейлор|walker:Уокер|moore:Мур|king:Кинг|clarke:Кларк|clark:Кларк|young:Янг|wood:Вуд|hughes:Хьюз|gray:Грей|price:Прайс|cole:Коул|knight:Найт|campbell:Кэмпбелл|morgan:Морган|johnson:Джонсон|thompson:Томпсон|harris:Харрис|green:Грин|baker:Бейкер|hall:Холл|evans:Эванс|edwards:Эдвардс|roberts:Робертс|phillips:Филлипс|phillip:Филлип|heath:Хит|small:Смолл|stone:Стоун|jackson:Джексон|james:Джеймс|cooper:Купер|turner:Тёрнер|parker:Паркер|mitchell:Митчелл|bailey:Бейли|cox:Кокс|ward:Уорд|wilson:Уилсон|williams:Уильямс|davies:Дэвис|davis:Дэвис|lewis:Льюис|robinson:Робинсон|hill:Хилл|black:Блэк|gordon:Гордон|osborne:Осборн|howe:Хоу|blake:Блейк|reid:Рид|shaw:Шоу|fox:Фокс|page:Пейдж|rice:Райс|george:Джордж|adams:Адамс|murray:Мюррей|graham:Грэм|kelly:Келли|bell:Белл|lee:Ли|cook:Кук|simpson:Симпсон|marshall:Маршалл|stewart:Стюарт|stevens:Стивенс|palmer:Палмер|foster:Фостер|barnes:Барнс|ross:Росс|henry:Генри|richards:Ричардс|bennett:Беннетт|jacobs:Джейкобс|heaven:Хевен|ogden:Огден'.split('|'))
UN = dict(x.split(':') for x in 'oleksandr:Александр|oleksii:Алексей|oleksiy:Алексей|mykola:Николай|dmytro:Дмитрий|andrii:Андрей|andriy:Андрей|serhii:Сергей|serhiy:Сергей|yevhen:Евгений|yevhenii:Евгений|yevheniy:Евгений|volodymyr:Владимир|mykhailo:Михаил|mykhaylo:Михаил|mykyta:Никита|kyrylo:Кирилл|danylo:Даниил|danyil:Даниил|vladyslav:Владислав|bohdan:Богдан|maksym:Максим|artem:Артём|denys:Денис|illia:Илья|illya:Илья|yehor:Егор|hlib:Глеб|matvii:Матвей|matviy:Матвей|tymofii:Тимофей|tymofiy:Тимофей|tymur:Тимур|oleh:Олег|ihor:Игорь|viktor:Виктор|vitalii:Виталий|vitaliy:Виталий|vasyl:Василий|yurii:Юрий|yuriy:Юрий|yaroslav:Ярослав|rostyslav:Ростислав|stanislav:Станислав|sviatoslav:Святослав|svyatoslav:Святослав|pavlo:Павел|petro:Пётр|zakhar:Захар|valentyn:Валентин|anton:Антон|david:Давид|heorhii:Георгий|heorhiy:Георгий|kostiantyn:Константин|kostyantyn:Константин|arsenii:Арсений|arseniy:Арсений|ivan:Иван|roman:Роман|nazar:Назар|makar:Макар|mark:Марк|marko:Марк|taras:Тарас|orest:Орест|daniil:Даниил|lev:Лев|timur:Тимур|eduard:Эдуард|ruslan:Руслан|dmytrii:Дмитрий|platon:Платон|nikita:Никита|artur:Артур|renat:Ренат|valerii:Валерий'.split('|'))
UL = {'данило': 'Даниил', 'дмитро': 'Дмитрий', 'олександр': 'Александр', 'олексій': 'Алексей', 'микола': 'Николай', 'андрій': 'Андрей', 'сергій': 'Сергей', 'євген': 'Евгений', 'євгеній': 'Евгений', 'володимир': 'Владимир', 'михайло': 'Михаил', 'микита': 'Никита', 'кирило': 'Кирилл', 'богдан': 'Богдан', 'артем': 'Артём', 'ілля': 'Илья', 'єгор': 'Егор', 'гліб': 'Глеб', 'матвій': 'Матвей', 'тимофій': 'Тимофей', 'олег': 'Олег', 'ігор': 'Игорь', 'віктор': 'Виктор', 'віталій': 'Виталий', 'василь': 'Василий', 'юрій': 'Юрий', 'ростислав': 'Ростислав', 'павло': 'Павел', 'петро': 'Пётр', 'георгій': 'Георгий', 'арсеній': 'Арсений', 'даниїл': 'Даниил', 'кіріл': 'Кирилл', 'антон': 'Антон', 'едуард': 'Эдуард', 'владислав': 'Владислав', 'максим': 'Максим', 'денис': 'Денис'}
def ukru(s):  # украинское имя кириллицей → русская запись
    w = s.replace('’', "'").split(); f = UL.get(w[0].lower())
    def t(x):
        x = re.sub(r'ський$', 'ский', re.sub(r'цький$', 'цкий', x.lower())); x = re.sub(r'ий$', 'ый', x) if re.search(r'[нлтрвм]ий$', x) else x
        x = re.sub(r"'", 'ъ', x); x = re.sub(r'^є', 'е', x); x = x.replace('ьо', 'ё').replace('йо', 'йо').replace('і', 'и').replace('ї', 'и').replace('є', 'е').replace('ґ', 'г'); return '-'.join(q[:1].upper() + q[1:] for q in x.split('-'))
    return ' '.join([f or t(w[0])] + [t(x) for x in w[1:]])
ENGL = {'Англия', 'Шотландия', 'Уэльс', 'Ирландия', 'Северная Ирландия', 'США', 'Канада', 'Австралия', 'Новая Зеландия', 'Ямайка'}
def ruN(n, na, en):
    if na == 'Украина':
        W9 = n.split(); o = [UN.get(nrm(W9[0]))] if nrm(W9[0]) in UN else []
        for x in W9[len(o):]:
            x = x.lower().replace('’', '').replace("'", '')
            for a, b in [('shch', 'щ'), ('zh', 'ж'), ('kh', 'х'), ('ch', 'ч'), ('sh', 'ш'), ('ts', 'ц')]: x = x.replace(a, b)
            x = re.sub(r'(с|s|ц)k(yi|yy|yj|iy|ii|y)$', lambda m: ('с' if m.group(1) != 'ц' else 'ц') + 'кий', x); x = re.sub(r'(yi|yy|iy|ii)$', 'ий', x)
            for a, b in [('iia', 'ия'), ('ia', 'я'), ('iu', 'ю'), ('ie', 'е'), ('yi', 'и'), ('ii', 'ий'), ('ya', 'я'), ('yu', 'ю'), ('ye', 'е'), ('yo', 'ё'), ('oi', 'ой'), ('ai', 'ай'), ('ei', 'ей'), ('oy', 'ой'), ('ay', 'ай'), ('ey', 'ей'), ('h', 'г'), ('y', 'и'), ('w', 'в'), ('v', 'в'), ('i', 'и'), ('c', 'ц'), ('j', 'й')]: x = x.replace(a, b)
            x = ''.join(NS['SINGLE'].get(q, q) for q in x); o.append('-'.join(q[:1].upper() + q[1:] for q in x.split('-')))
        return ' '.join(o)
    ws = n.split(); res = []
    for i, w in enumerate(ws):
        l = nrm(w)
        if '-' not in w and na in ENGL | ({'Нигерия', 'Гана'} if not i else set()) and l in (FN if not i else SN): res.append((FN if not i else SN)[l]); continue
        x = w.lower()
        if en in NS['FRA']: x = re.sub('ien', 'ьен', x); x = re.sub('illy', 'ийи', x); x = re.sub('ill(?=[aeo])', 'ий', x); x = x.replace('y', 'и') if x.endswith('y') else x
        elif en in NS['SLAV']: x = x.replace('nja', 'нья').replace('lja', 'лья').replace('nje', 'нье').replace('ija', 'ия').replace('ja', 'я').replace('ju', 'ю').replace('aj', 'ай').replace('ij', 'ий')
        elif en in NS['GER']: x = re.sub(r'(?<=[bcdfgklmnprstvz])ja', 'ья', x); x = re.sub(r'(?<=[bcdfgklmnprstvz])jo', 'ьо', x); x = x.replace('ja', 'я').replace('ju', 'ю')
        elif en in NS['POR']: x = x.replace('gue', 'ге').replace('gui', 'ги').replace('que', 'ке').replace('qui', 'ки')
        elif en in NS['SPA'] or en in NS['ITA']: pass
        else: x = x.replace('ya', 'я').replace('yu', 'ю').replace('yo', 'ё' if en == 'South Korea' else 'йо').replace('ye', 'е'); x = re.sub('ie$', 'и', x); x = re.sub(r'(?<=[aeou])y', 'й', x); x = re.sub(r'(?<=[a-z])nj', 'ндж', x)
        q = translit(x, en); q = re.sub(r'иэ', 'ие', q); q = re.sub(r'йи$', 'й', q); q = re.sub(r'(.)\1\1+', r'\1\1', q); res.append('-'.join(z[:1].upper() + z[1:] for z in q.split('-')))
    return ' '.join(res)
def tpl(x, i):
    d = 0; j = i
    while j < len(x):
        if x[j:j+2] == '{{': d += 1; j += 2
        elif x[j:j+2] == '}}':
            d -= 1; j += 2
            if not d: return x[i:j]
        else: j += 1
    return ''
def args(t):
    out = {}; d = 0; cur = ''; parts = []
    for ch in re.split(r'(\{\{|\}\}|\[\[|\]\]|\|)', t[2:-2]):
        if ch in ('{{', '[['): d += 1
        if ch in ('}}', ']]'): d -= 1
        if ch == '|' and not d: parts.append(cur); cur = ''
        else: cur += ch
    for p in parts + [cur]:
        if '=' in p: k, v = p.split('=', 1); out[k.strip().lower()] = v.strip()
    return out
POS = {'GK': 'GK', 'DF': 'DF', 'MF': 'MF', 'FW': 'FW'}; P = {}
def put(name, pos, nat, born, cl, src, ru=''):
    if not name or pos not in POS: return
    k = nrm(name); o = P.setdefault(k, {'n': name, 'p': pos, 'na': '', 'y': 0, 'c': '', 's': set(), 'ru': ''})
    if nat and not o['na']: o['na'] = nat
    if born and not o['y']: o['y'] = born
    if cl and (not o['c'] or src == 'ac'): o['c'] = cl
    if ru: o['ru'] = ru
    o['s'].add(src)
for f in sorted(glob.glob(wp + '/*.json')):
    try: pages = json.load(open(f, encoding='utf8'))['query']['pages']
    except Exception: continue
    for pg in pages:
        if 'revisions' not in pg: continue
        t, x = pg['title'], pg['revisions'][0]['slots']['main']['content']; tour = 'squads' in t or 'Championship' in t; m = re.match(r'(.*?) (?:men\'s )?national under-', t); nt = EN.get(m.group(1)) if m else None; home = None if tour or m else club('Fiorentina' if 'Fiorentina' in t else re.sub(r' (F\.C\.|A\.F\.C\.)? ?(Under-21s|Reserves|EDS|Academy|Youth Sector|Junior Team|B Team|B and|U23).*', r' \1', t))
        if re.fullmatch(r'FC (St\. Pauli|Dynamo Kyiv)', t): continue  # страница первой команды
        if not (tour or m or home): print('страница без клуба:', t); continue
        head = team = ''; loan = False
        for q in re.finditer(r'\n(=+)\s*(.*?)\s*\1|\{\{\s*(?:nat )?(?:e?fs|football squad)[^|{}]*player', x, re.I):
            if q.group(1): head = link(q.group(2)); lv = len(q.group(1)); top = head if lv == 2 else locals().get('top', ''); team = EN.get(head, team if lv > 3 else ''); continue
            a = args(tpl(x, q.start())); full = (top + ' ' + head).lower()
            if re.search(r'u-?1[0-4]\b|u1[0-6]/|under-?1[0-4]\b|former|notable|cadet|infantil', full): continue
            bd = re.search(r'birth date[^|]*((?:\|[^|}]*)+)', a.get('age', '') + a.get('dob', ''), re.I); ys = [int(v) for v in re.findall(r'\b(200\d|201\d)\b', bd.group(1))] if bd else []; y = ys[-1] if ys else 0
            if tour or m: put(link(a.get('name', '')), a.get('pos', '').strip()[:2], team if tour else nt, y, club(link(a.get('club', ''))) or club(re.sub(r'.*\[\[([^|\]]*).*', r'\1', a.get('club', ''))), 'nt')
            else:
                if not y: y = -2009 if re.search(r'u-?17|under-17|juvenil b', full) else -2008 if re.search(r'u-?1[89]|under-1[89]|juvenil|youth|academy squad', full) else -2007 if re.search(r'u-?2[13]|under-2[13]', full + ' ' + t.lower()) and 'F.C.' in t else 0  # возраст второй команды неизвестен: могут быть и взрослые
                put(link(a.get('name', '')), a.get('pos', '').strip()[:2], NAT.get(a.get('nat', '').strip().upper()) or EN.get(a.get('nat', '').strip()), y, home, 'ac')
WP = {'goalkeeper': 'GK', 'defender': 'DF', 'back': 'DF', 'midfield': 'MF', 'winger': 'FW', 'forward': 'FW', 'striker': 'FW'}
D = {}
for f in glob.glob(wd + '/*.csv'):
    for r in csv.DictReader(open(f, encoding='utf8')):
        if not (r.get('dob') or '')[:4].isdigit() or not r['e']: continue
        y = int(r['dob'][:4]); na = next((EN[n] for n in (r['nat'] or '').split('|') if n in EN), ''); ru = r['r'] or ''
        if not ru and na == 'Украина' and re.search('[а-яіїєґ]', r['u'] or ''): ru = ukru(r['u'])
        if ',' in ru and ru.count(',') == 1: ru = ' '.join(x.strip() for x in ru.split(',')[::-1])  # «Ямаль, Ламин»
        cs = sorted([(c.split('@')[1] or '0', club(c.split('@')[0])) for c in (r['clubs'] or '').split('|') if '@' in c and 'national' not in c and club(c.split('@')[0])]); pos = next((v for k, v in WP.items() if k in (r['pos'] or '')), '')
        D.setdefault(nrm(r['e']), []).append((y, na, ru, cs[-1][1] if cs else '', pos, r['e']))
UC = dict(x.split(':') for x in 'полісся:Полесье|металіст 1925:Харьков|лнз:ЛНЗ|динамо:Динамо Киев|шахтар:Шахтёр|зоря:Заря|буковина:Буковина|карпати:Карпаты|колос:Колос|верес:Верес|оболонь:Оболонь|епіцентр:Эпицентр|чорноморець:Черноморец|лівий берег:Левый Берег|кудрівка:Кудровка|кривбас:Кривбасс|олександрія:Александрия|інгулець:Ингулец|металіст:Металлист|вікторія:Виктория Сумы|нива:Нива Тернополь|прикарпаття:Прикарпатье|агробізнес:Агробизнес|юкса:ЮКСА|чернігів:Чернигов|пробій:Пробой|куликівбілка:Кулыкив-Белка'.split('|'))
UPOS = {'воротар': 'GK', 'захисник': 'DF', 'півзахисник': 'MF', 'хавбек': 'MF', 'нападник': 'FW', 'вінгер': 'FW', 'вінґер': 'FW', 'форвард': 'FW'}
for f in sorted(glob.glob(uk + '/*_*.json')):
    for pg in json.load(open(f, encoding='utf8')):
        x = pg['revisions'][0]['slots']['main']['content'] if 'revisions' in pg else ''; g = lambda k: (re.search(r"\|\s*" + k + r"\s*=\s*(.*)", x) or [0, ''])[1]
        y = re.search(r'(20\d\d)', g('дата-народження')); n = link(g("ім'я")); ps = link(g('позиція')).lower(); m = re.search(r'півзахисник|хавбек|захисник|нападник|в[іи]н[гґ]ер|форвард|воротар', ps); c = re.search(r'«([^»]+)»', g('поточний-клуб')); c = c.group(1).lower() if c else ''
        if not y or not m or not re.search('[а-яіїє]', n) or len(n.split()) != 2: continue
        c = 'металіст 1925' if '1925' in g('поточний-клуб') else re.sub(r'-?\d+$|[^а-яіїєґ0-9 ]', '', c).strip(); q = ukru(n); k = 'ua' + q; P[k] = {'n': q, 'p': UPOS.get(m.group(0), 'MF'), 'na': 'Украина', 'y': int(y.group(1)), 'c': UC.get(c, ''), 's': {'nt'}, 'ru': q}
for k, o in P.items():
    L = [d for d in D.get(k, []) if (not o['y'] or o['y'] < 0 or abs(d[0] - o['y']) < 1) and (not o['na'] or not d[1] or d[1] == o['na'] or o['na'] in ('Шотландия', 'Уэльс', 'Ирландия', 'Северная Ирландия'))]
    if len(L) == 1:
        d = L[0]; o['ru'] = o['ru'] or d[2]; o['na'] = o['na'] or d[1]
        if o['y'] <= 0: o['y'] = d[0]
        o['c'] = o['c'] or d[3]
for k, L in D.items():
    if k not in P and len(L) == 1 and L[0][3] and L[0][4]: y, na, ru, c, pos, e = L[0]; put(e, pos, na or HOME[LG[c]], y, c, 'wd', ru)
have = collections.defaultdict(list)
for t, y, na, c, *_ in W['p']: have[t.lower().replace('ё', 'е')].append((y, c)); have[(t.split(' ')[-1].lower().replace('ё', 'е'), t[:1].lower())].append((y, c))
LAT = {(nrm(p['alt'] or ''), p['born']) for p in json.load(open(pj, encoding='utf8'))}  # те же люди под другим русским написанием
skel = lambda s: re.sub(r'(.)\1+', r'\1', re.sub('[^бвгджзклмнпрстфхцчшщ]', '', s.lower()))
SK = {(skel(t), y) for t, y, *_ in W['p']}
out = []; dup = 0; seen = set(); seen2 = set()
for o in P.values():
    y = abs(o['y']); na = o['na']
    if not na or not y or y < 2006 or y > 2011 or (y > 2009 and 'nt' not in o['s']) or (not o['c'] and 'nt' not in o['s']): continue
    ru = o['ru'] if re.search('[а-яё]', o['ru']) and ',' not in o['ru'] else ruN(o['n'], na, {'Кот-д’Ивуар': "Côte d'Ivoire", 'Чехия': 'Czechia', 'ДР Конго': 'Congo DR'}.get(na) or R2E.get(na, ''))
    ru = re.sub(r'\bАл-', 'Аль-', re.sub(r'\s*\(.*?\)', '', ru)).strip(); w = ru.split()
    if len(w) > 3 or not w or re.search('[^а-яёА-ЯЁ \\-’\'ъ]', ru): continue
    if len(w) == 3 and w[1].lower() not in ('де', 'ван', 'ди', 'да', 'эль', 'ле', 'ла', 'дер', 'дос', 'фон', 'аль'): w = [w[0], w[1] if na in ('Испания', 'Аргентина', 'Мексика', 'Колумбия') else w[2]]; ru = ' '.join(w)
    for a, b in [(r'(?<=[бвгдзклмнпрстф])йо', 'ьо'), (r'(?<=[бвгдзклмнпрстф])й(?=[иеа])', 'ь'), (r'ийо', 'ио'), (r'лч', 'льч'), (r'^Федир\b', 'Фёдор'), (r'^Данило\b', 'Даниил'), (r'^Глиб\b', 'Глеб'), (r'^Демян\b', 'Демьян'), (r'^Ерик\b', 'Эрик'), (r'жний$', 'жный'), (r'\bРибак$', 'Рыбак'), (r'\bДжр\b', '')]: ru = re.sub(a, b, ru)
    ru = ru.strip()
    if re.search(r'(ович|евич)$', ru) and na == 'Украина' and ' ' in ru and re.search(r'(ин|ов|ук|ко|ий) ', ru): continue
    k = ru.lower().replace('ё', 'е'); near = have.get(k, [])[:] + [q for q in have.get((k.split(' ')[-1], k[:1]), []) if abs(q[0] - y) < 2 and (q[1] == o['c'])]
    if any((nrm(o['n']), y + d) in LAT for d in (-1, 0, 1)) or (len(skel(ru)) > 4 and any((skel(ru), y + d) in SK for d in ((0,) if o['y'] > 0 else (-2, -1, 0, 1, 2)))): dup += 1; continue
    if near or k in seen: dup += 1; continue
    k2 = (k.split(' ')[-1], y, na); 
    if len(w) > 1 and k2 in seen2 and k[:1] in 'еэиаияйё': dup += 1; continue
    seen2.add(k2); seen.add(k); out.append((ru, o['p'], y, na, o['c'], 1 if 'nt' in o['s'] else 0))
out.sort(key=lambda r: (r[4] or 'я', r[2], r[0]))
NA = sorted({r[3] for r in out}); CL = sorted({r[4] for r in out if r[4]})
rows = '|'.join(';'.join([r[0], r[1][0], str(r[2] - 2000), str(NA.index(r[3])), str(CL.index(r[4])) if r[4] else '', '1' if r[5] else '']).rstrip(';') for r in out)
open('js/data/careeryouth.js', 'w', encoding='utf8').write('// Настоящие воспитанники академий: имя;линия;год;страна;клуб;игрок сборной. Источники: Википедия (CC BY-SA 4.0), Wikidata (CC0). Сборка: tools/data/build_youth.py — руками не править.\n\'use strict\';\nconst CAREER_YOUTH = { na: %s, cl: %s, p: "%s" };\nif (typeof module !== \'undefined\') module.exports = CAREER_YOUTH;\n' % (json.dumps(NA, ensure_ascii=False), json.dumps(CL, ensure_ascii=False), rows))
print('всего', len(out), 'уже в игре', dup, 'с клубом', sum(1 for r in out if r[4]), 'по годам', dict(sorted(collections.Counter(r[2] for r in out).items())), 'с русским именем из базы', sum(1 for o in P.values() if o['ru']))
print(collections.Counter(r[4] for r in out).most_common(60)); print(collections.Counter(r[3] for r in out).most_common(14)); import random; random.seed(3); [print(r) for r in random.sample(out, 30)]
