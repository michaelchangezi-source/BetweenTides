// Canon: original last-home-expanded/js/data.js, REGIONS and all 40 locations.
// Geographic layout and 3D site adaptation are new; names, descriptions, risk, distance and loot kinds are original.
export const REGIONS = [
  {
    "id": "ring",
    "name": "城郊環線",
    "desc": "一切開始嘅地方：住宅、商場、工業區，同你哋最熟悉嘅街道。",
    "seed": 7,
    "color": "#4a6640",
    "position": [
      29,
      67
    ],
    "locations": [
      "suburb",
      "tenement",
      "market",
      "school",
      "camp",
      "police",
      "depot",
      "hospital",
      "farm",
      "industry",
      "mall",
      "base"
    ]
  },
  {
    "id": "coast",
    "name": "海岸公路",
    "desc": "沿住海邊嘅公路。空氣有鹽味，海仲係咁藍。",
    "seed": 31,
    "color": "#4a7050",
    "position": [
      18,
      86
    ],
    "locations": [
      "fishpier",
      "seaside",
      "beachmart",
      "lighthouse",
      "yacht",
      "seafood",
      "marinepol",
      "seaclinic",
      "mangrove",
      "container"
    ]
  },
  {
    "id": "hills",
    "name": "山嶺小鎮",
    "desc": "霧多、路斜、人少。山上嘅小鎮好似瞓咗，唔係死咗。",
    "seed": 53,
    "color": "#3f6038",
    "position": [
      40,
      25
    ],
    "locations": [
      "villa",
      "onsen",
      "townmart",
      "mine",
      "observatory",
      "ranger",
      "terrace",
      "hillclinic",
      "cable",
      "huntlodge"
    ]
  },
  {
    "id": "north",
    "name": "北面河谷",
    "desc": "電波嘅來源。有田、有井、有細路返學嘅河谷農社，就喺呢度。",
    "seed": 97,
    "color": "#557040",
    "position": [
      76,
      22
    ],
    "locations": [
      "valleyfarm",
      "rivertown",
      "granary",
      "dam",
      "fieldlab",
      "northmart",
      "checkpoint",
      "birchwood"
    ]
  }
];
export const WORLD_REGIONS=REGIONS;
export const WORLD_LOCATIONS = [
  {
    "id": "suburb",
    "name": "近郊住宅區",
    "dist": 6,
    "danger": 1,
    "spots": 7,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "排屋一間間，門都虛掩。曾經係最普通嘅生活。",
    "regionId": "ring",
    "siteKind": "home",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 39,
    "requiredVisits": 0,
    "clues": [
      "廚房抽屜夾住一張全家福，背面寫住「去北面搵大家」。",
      "門邊鞋架有泥印，屋主係帶住行李離開。"
    ],
    "landmark": "廚房抽屜夾住一張全家福，背面寫住「去北面搵大家」。",
    "firstVisit": "沿途紀錄 · 近郊住宅區",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "tenement",
    "name": "舊唐樓群",
    "dist": 9,
    "danger": 1,
    "spots": 8,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "樓梯窄窄，信箱塞滿冇人收嘅信。",
    "regionId": "ring",
    "siteKind": "tenement",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 44,
    "requiredVisits": 0,
    "clues": [
      "住戶把逃生地圖貼在信箱，後巷比樓梯間安全。",
      "Simon認出舊式水掣，可以拆走修理屋企。"
    ],
    "landmark": "住戶把逃生地圖貼在信箱，後巷比樓梯間安全。",
    "firstVisit": "沿途紀錄 · 舊唐樓群",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "market",
    "name": "超級市場",
    "dist": 12,
    "danger": 2,
    "spots": 9,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "貨架東歪西倒，但角落總有漏網之魚。",
    "regionId": "ring",
    "siteKind": "shop",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 48,
    "requiredVisits": 0,
    "clues": [
      "未開封乾糧藏在倒下貨架背面。",
      "地上玻璃會發聲，貼住中央走道慢行。"
    ],
    "landmark": "未開封乾糧藏在倒下貨架背面。",
    "firstVisit": "沿途紀錄 · 超級市場",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "school",
    "name": "廢棄小學",
    "dist": 14,
    "danger": 1,
    "spots": 7,
    "loot": {
      "wood": 1,
      "meds": 1,
      "voucher": 1
    },
    "desc": "黑板仲寫住最後一課。媽媽話想去睇下。",
    "regionId": "ring",
    "siteKind": "school",
    "lootTable": "school",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 51,
    "requiredVisits": 1,
    "clues": [
      "Christina望住黑板：最後一堂係寫俾未來嘅自己。",
      "圖書角記錄咗鄰里分發藥物嘅位置。"
    ],
    "landmark": "Christina望住黑板：最後一堂係寫俾未來嘅自己。",
    "firstVisit": "沿途紀錄 · 廢棄小學",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "camp",
    "name": "森林營地",
    "dist": 16,
    "danger": 1,
    "spots": 6,
    "loot": {
      "herb": 2,
      "water": 3
    },
    "desc": "鳥鳴如舊。呢度幾乎令人忘記末日。",
    "regionId": "ring",
    "siteKind": "camp",
    "lootTable": "forest",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 54,
    "requiredVisits": 1,
    "clues": [
      "營火早已熄滅，但防水袋仍然完整。",
      "Karina認到附近可食用香草，採葉要留根。"
    ],
    "landmark": "營火早已熄滅，但防水袋仍然完整。",
    "firstVisit": "沿途紀錄 · 森林營地",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "police",
    "name": "警署",
    "dist": 18,
    "danger": 2,
    "spots": 7,
    "loot": {
      "ammo": 3,
      "parts": 1
    },
    "desc": "軍械房嘅門唔知仲鎖唔鎖住。",
    "regionId": "ring",
    "siteKind": "checkpoint",
    "lootTable": "mil",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 57,
    "requiredVisits": 1,
    "clues": [
      "值日簿記錄咗最後一批居民撤離路線。",
      "軍械房已有撬痕，剩低嘅彈藥要先檢查受潮。"
    ],
    "landmark": "值日簿記錄咗最後一批居民撤離路線。",
    "firstVisit": "沿途紀錄 · 警署",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "depot",
    "name": "物流倉庫",
    "dist": 20,
    "danger": 2,
    "spots": 10,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "一排排貨架高到睇唔到頂。",
    "regionId": "ring",
    "siteKind": "warehouse",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 60,
    "requiredVisits": 1,
    "clues": [
      "貨單指向北區種子箱，編號0714。",
      "高層貨架已歪，保持中間走廊暢通。"
    ],
    "landmark": "貨單指向北區種子箱，編號0714。",
    "firstVisit": "沿途紀錄 · 物流倉庫",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "hospital",
    "name": "區域醫院",
    "dist": 22,
    "danger": 3,
    "spots": 9,
    "loot": {
      "meds": 2,
      "water": 1
    },
    "desc": "藥房係寶庫，但黑暗嘅走廊有嘢喺度行。",
    "regionId": "ring",
    "siteKind": "clinic",
    "lootTable": "med",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 63,
    "requiredVisits": 2,
    "clues": [
      "藥房冷鏈失效，挑選密封、未變色嘅物資。",
      "病床旁留低一段家人互相報平安嘅錄音。"
    ],
    "landmark": "藥房冷鏈失效，挑選密封、未變色嘅物資。",
    "firstVisit": "沿途紀錄 · 區域醫院",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "farm",
    "name": "荒廢農場",
    "dist": 25,
    "danger": 1,
    "spots": 8,
    "loot": {
      "seeds": 2,
      "potato": 2
    },
    "desc": "田野長滿野草，穀倉仲有存糧氣味。",
    "regionId": "ring",
    "siteKind": "farm",
    "lootTable": "farm",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 68,
    "requiredVisits": 1,
    "clues": [
      "野草下面仍有薯仔，收成後可分苗。",
      "穀倉牆上畫住附近水井位置。"
    ],
    "landmark": "野草下面仍有薯仔，收成後可分苗。",
    "firstVisit": "沿途紀錄 · 荒廢農場",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "industry",
    "name": "工業園",
    "dist": 28,
    "danger": 2,
    "spots": 9,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "機器沉默。零件同物料嘅天堂。",
    "regionId": "ring",
    "siteKind": "industry",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 72,
    "requiredVisits": 1,
    "clues": [
      "停電前維修紀錄列出可通用嘅濾水泵零件。",
      "Simon話先搵手動工具，唔好接觸破損電線。"
    ],
    "landmark": "停電前維修紀錄列出可通用嘅濾水泵零件。",
    "firstVisit": "沿途紀錄 · 工業園",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "mall",
    "name": "隧道商場",
    "dist": 30,
    "danger": 3,
    "spots": 10,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "成條隧道改建嘅商場，深處冇光。",
    "regionId": "ring",
    "siteKind": "mall",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 75,
    "requiredVisits": 2,
    "clues": [
      "避難箭咀通往有自然光嘅出入口。",
      "餐廳後倉比正門貨架保存得更好。"
    ],
    "landmark": "避難箭咀通往有自然光嘅出入口。",
    "firstVisit": "沿途紀錄 · 隧道商場",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "base",
    "name": "軍事基地",
    "dist": 40,
    "danger": 3,
    "spots": 10,
    "loot": {
      "ammo": 3,
      "parts": 1
    },
    "desc": "最危險，亦係最豐厚。爸爸叫你三思。",
    "regionId": "ring",
    "siteKind": "base",
    "lootTable": "mil",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 90,
    "requiredVisits": 2,
    "clues": [
      "最後通訊叫人向河谷撤離，並非增援。",
      "彈箱封條完整，但周圍有密集腳印。"
    ],
    "landmark": "最後通訊叫人向河谷撤離，並非增援。",
    "firstVisit": "沿途紀錄 · 軍事基地",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "fishpier",
    "name": "漁村碼頭",
    "dist": 6,
    "danger": 1,
    "spots": 7,
    "loot": {
      "seeds": 2,
      "potato": 2
    },
    "desc": "漁船擱喺灘上。倉入面仲有一排排罐頭同漁具。",
    "regionId": "coast",
    "siteKind": "pier",
    "lootTable": "farm",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 39,
    "requiredVisits": 0,
    "clues": [
      "潮汐表標出清晨係最安全嘅靠岸時間。",
      "漁具箱內有修補魚網同釣線嘅材料。"
    ],
    "landmark": "潮汐表標出清晨係最安全嘅靠岸時間。",
    "firstVisit": "沿途紀錄 · 漁村碼頭",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "seaside",
    "name": "海濱別墅區",
    "dist": 9,
    "danger": 1,
    "spots": 8,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "有錢人走得急，屋入面乜都留低晒。",
    "regionId": "coast",
    "siteKind": "home",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 44,
    "requiredVisits": 0,
    "clues": [
      "客廳牆上嘅結婚照仍然乾爽。Karina靜靜抹走灰塵。",
      "地下室有海水線，唔好拿走浸過水嘅食物。"
    ],
    "landmark": "客廳牆上嘅結婚照仍然乾爽。Karina靜靜抹走灰塵。",
    "firstVisit": "沿途紀錄 · 海濱別墅區",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "beachmart",
    "name": "濱海超市",
    "dist": 12,
    "danger": 2,
    "spots": 9,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "凍櫃早就唔凍，但貨倉深處未必空。",
    "regionId": "coast",
    "siteKind": "shop",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 48,
    "requiredVisits": 0,
    "clues": [
      "存貨表寫住淡水運到後倉，沿冷櫃右面行。",
      "窗邊罐頭已生鏽，入面一排仲完整。"
    ],
    "landmark": "存貨表寫住淡水運到後倉，沿冷櫃右面行。",
    "firstVisit": "沿途紀錄 · 濱海超市",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "lighthouse",
    "name": "燈塔",
    "dist": 15,
    "danger": 1,
    "spots": 6,
    "loot": {
      "wood": 1,
      "meds": 1,
      "voucher": 1
    },
    "desc": "燈已經唔轉。守塔人留低咗好多故事。",
    "regionId": "coast",
    "siteKind": "lighthouse",
    "lootTable": "school",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 53,
    "requiredVisits": 1,
    "clues": [
      "守塔日誌寫住：有人望見盞燈，就唔算白守。",
      "航海圖標出另一條避開山泥嘅路。"
    ],
    "landmark": "守塔日誌寫住：有人望見盞燈，就唔算白守。",
    "firstVisit": "沿途紀錄 · 燈塔",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "yacht",
    "name": "遊艇會",
    "dist": 17,
    "danger": 2,
    "spots": 8,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "遊艇冧晒喺碼頭。引擎零件係寶。",
    "regionId": "coast",
    "siteKind": "marina",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 56,
    "requiredVisits": 1,
    "clues": [
      "艇主維修箱有通用螺帽同油管。",
      "浮橋已鬆脫，只能在乾船塢搜索。"
    ],
    "landmark": "艇主維修箱有通用螺帽同油管。",
    "firstVisit": "沿途紀錄 · 遊艇會",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "seafood",
    "name": "海鮮酒家",
    "dist": 19,
    "danger": 2,
    "spots": 8,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "大魚缸乾塘。廚房同酒窖值得一搜。",
    "regionId": "coast",
    "siteKind": "restaurant",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 59,
    "requiredVisits": 1,
    "clues": [
      "婚宴相簿夾住一道家常菜手寫食譜。",
      "魚缸乾塘，仍可拆用氣泵同濾材。"
    ],
    "landmark": "婚宴相簿夾住一道家常菜手寫食譜。",
    "firstVisit": "沿途紀錄 · 海鮮酒家",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "marinepol",
    "name": "水警基地",
    "dist": 23,
    "danger": 2,
    "spots": 7,
    "loot": {
      "ammo": 3,
      "parts": 1
    },
    "desc": "快艇擱淺，軍械房門半開。",
    "regionId": "coast",
    "siteKind": "checkpoint",
    "lootTable": "mil",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 65,
    "requiredVisits": 1,
    "clues": [
      "巡邏航線圖記低咗最後有回應嘅哨站。",
      "工具袋掛喺岸邊，唔使冒險登船。"
    ],
    "landmark": "巡邏航線圖記低咗最後有回應嘅哨站。",
    "firstVisit": "沿途紀錄 · 水警基地",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "seaclinic",
    "name": "海濱診所",
    "dist": 26,
    "danger": 2,
    "spots": 8,
    "loot": {
      "meds": 2,
      "water": 1
    },
    "desc": "細細間，但藥房執得整齊。",
    "regionId": "coast",
    "siteKind": "clinic",
    "lootTable": "med",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 69,
    "requiredVisits": 1,
    "clues": [
      "病歷架上有居民互助配藥紀錄。",
      "Christina提醒先檢查藥物包裝有冇受潮。"
    ],
    "landmark": "病歷架上有居民互助配藥紀錄。",
    "firstVisit": "沿途紀錄 · 海濱診所",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "mangrove",
    "name": "紅樹林營地",
    "dist": 29,
    "danger": 1,
    "spots": 6,
    "loot": {
      "herb": 2,
      "water": 3
    },
    "desc": "水鳥成群。呢度嘅黃昏會令人唔記得晒所有嘢。",
    "regionId": "coast",
    "siteKind": "mangrove",
    "lootTable": "forest",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 74,
    "requiredVisits": 2,
    "clues": [
      "鳥群一直向淡水支流飛，可以辨認方向。",
      "木棧道有斷板，唔好走入潮泥。"
    ],
    "landmark": "鳥群一直向淡水支流飛，可以辨認方向。",
    "firstVisit": "沿途紀錄 · 紅樹林營地",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "container",
    "name": "貨櫃碼頭",
    "dist": 36,
    "danger": 3,
    "spots": 10,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "幾千個貨櫃，冇人知入面有乜。",
    "regionId": "coast",
    "siteKind": "container",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 84,
    "requiredVisits": 2,
    "clues": [
      "貨櫃編號對應食品同工業物料兩條通道。",
      "堆疊傾斜一邊不能通過，沿地面箱走。"
    ],
    "landmark": "貨櫃編號對應食品同工業物料兩條通道。",
    "firstVisit": "沿途紀錄 · 貨櫃碼頭",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "villa",
    "name": "山腰村屋",
    "dist": 7,
    "danger": 1,
    "spots": 7,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "石屋沿山而建。窗台仲擺住乾花。",
    "regionId": "hills",
    "siteKind": "home",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 41,
    "requiredVisits": 0,
    "clues": [
      "窗台乾花用細繩綁住，屋主有好好照顧過呢間屋。",
      "山邊儲水缸留有雨水，過濾後先使用。"
    ],
    "landmark": "窗台乾花用細繩綁住，屋主有好好照顧過呢間屋。",
    "firstVisit": "沿途紀錄 · 山腰村屋",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "onsen",
    "name": "溫泉旅館",
    "dist": 10,
    "danger": 1,
    "spots": 8,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "水池仲有暖意。毛巾疊得整整齊齊。",
    "regionId": "hills",
    "siteKind": "onsen",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 45,
    "requiredVisits": 0,
    "clues": [
      "旅館留言簿寫住「下次一家人再嚟」。",
      "溫泉管線仍有餘溫，但飲用水要另外取得。"
    ],
    "landmark": "旅館留言簿寫住「下次一家人再嚟」。",
    "firstVisit": "沿途紀錄 · 溫泉旅館",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "townmart",
    "name": "小鎮市集",
    "dist": 12,
    "danger": 2,
    "spots": 9,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "一條老街，鋪頭細細間，但密。",
    "regionId": "hills",
    "siteKind": "market",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 48,
    "requiredVisits": 0,
    "clues": [
      "商戶用粉筆寫低最後互相交換嘅價錢。",
      "街尾菜檔有曬乾種子，適合河灣種植。"
    ],
    "landmark": "商戶用粉筆寫低最後互相交換嘅價錢。",
    "firstVisit": "沿途紀錄 · 小鎮市集",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "mine",
    "name": "廢棄礦場",
    "dist": 15,
    "danger": 2,
    "spots": 9,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "運礦車生晒鏽。工具房係寶庫。",
    "regionId": "hills",
    "siteKind": "mine",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 53,
    "requiredVisits": 1,
    "clues": [
      "工具房有安全帽，礦坑入口已封。",
      "採掘日誌標示地底積氣，搜索留在地面。"
    ],
    "landmark": "工具房有安全帽，礦坑入口已封。",
    "firstVisit": "沿途紀錄 · 廢棄礦場",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "observatory",
    "name": "山頂天文台",
    "dist": 18,
    "danger": 1,
    "spots": 6,
    "loot": {
      "wood": 1,
      "meds": 1,
      "voucher": 1
    },
    "desc": "圓頂打開咗一半，望遠鏡仲對住天。",
    "regionId": "hills",
    "siteKind": "observatory",
    "lootTable": "school",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 57,
    "requiredVisits": 1,
    "clues": [
      "星圖背面寫住一封未寄出嘅生日祝福。",
      "望遠鏡還能轉動，Simon調好焦距畀大家望。"
    ],
    "landmark": "星圖背面寫住一封未寄出嘅生日祝福。",
    "firstVisit": "沿途紀錄 · 山頂天文台",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "ranger",
    "name": "護林站",
    "dist": 20,
    "danger": 1,
    "spots": 7,
    "loot": {
      "herb": 2,
      "water": 3
    },
    "desc": "瞭望塔仲企得穩。日誌寫到最後一日。",
    "regionId": "hills",
    "siteKind": "lookout",
    "lootTable": "forest",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 60,
    "requiredVisits": 1,
    "clues": [
      "護林員記錄咗通往河谷嘅安全山徑。",
      "觀景塔梯級損壞，地面小屋仍可搜索。"
    ],
    "landmark": "護林員記錄咗通往河谷嘅安全山徑。",
    "firstVisit": "沿途紀錄 · 護林站",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "terrace",
    "name": "梯田農莊",
    "dist": 23,
    "danger": 1,
    "spots": 8,
    "loot": {
      "seeds": 2,
      "potato": 2
    },
    "desc": "一級一級嘅田，野生咗，但仲有嘢生。",
    "regionId": "hills",
    "siteKind": "terrace",
    "lootTable": "farm",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 65,
    "requiredVisits": 1,
    "clues": [
      "田埂仍有自然灌溉，Karina記低水流方向。",
      "稻草堆底下有當季可以留種嘅作物。"
    ],
    "landmark": "田埂仍有自然灌溉，Karina記低水流方向。",
    "firstVisit": "沿途紀錄 · 梯田農莊",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "hillclinic",
    "name": "山區衛生站",
    "dist": 25,
    "danger": 2,
    "spots": 7,
    "loot": {
      "meds": 2,
      "water": 1
    },
    "desc": "細但齊全。藥櫃仲鎖住——好兆頭。",
    "regionId": "hills",
    "siteKind": "clinic",
    "lootTable": "med",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 68,
    "requiredVisits": 1,
    "clues": [
      "義診名冊寫滿外地居民，醫生一直留到最後。",
      "玻璃藥櫃上鎖，工具可以減少搜索聲響。"
    ],
    "landmark": "義診名冊寫滿外地居民，醫生一直留到最後。",
    "firstVisit": "沿途紀錄 · 山區衛生站",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "cable",
    "name": "纜車站",
    "dist": 28,
    "danger": 2,
    "spots": 8,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "車廂吊喺半空。機房零件冇人掂過。",
    "regionId": "hills",
    "siteKind": "cable",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 72,
    "requiredVisits": 2,
    "clues": [
      "站務員把纜車留在靠站位置，沒有再開出。",
      "機房有應急手柄同耐用電纜。"
    ],
    "landmark": "站務員把纜車留在靠站位置，沒有再開出。",
    "firstVisit": "沿途紀錄 · 纜車站",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "huntlodge",
    "name": "獵人木屋",
    "dist": 32,
    "danger": 2,
    "spots": 7,
    "loot": {
      "ammo": 3,
      "parts": 1
    },
    "desc": "牆上掛住鹿角。彈藥櫃收得好埋。",
    "regionId": "hills",
    "siteKind": "lodge",
    "lootTable": "mil",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 78,
    "requiredVisits": 2,
    "clues": [
      "獵人筆記提醒唔好浪費彈藥嚇走動物。",
      "木屋煙囪已封，小心地板腐木。"
    ],
    "landmark": "獵人筆記提醒唔好浪費彈藥嚇走動物。",
    "firstVisit": "沿途紀錄 · 獵人木屋",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "valleyfarm",
    "name": "河谷農社",
    "dist": 5,
    "danger": 0,
    "spots": 6,
    "loot": {
      "seeds": 2,
      "potato": 2
    },
    "desc": "電波嘅源頭。真係有人、有田、有炊煙。",
    "regionId": "north",
    "siteKind": "farm",
    "lootTable": "farm",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 38,
    "requiredVisits": 0,
    "clues": [
      "農社孩子畫咗一家四口同綠色雙層巴士。",
      "大家約定只取需要嘅種子，留低下一造。"
    ],
    "landmark": "農社孩子畫咗一家四口同綠色雙層巴士。",
    "firstVisit": "沿途紀錄 · 河谷農社",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "rivertown",
    "name": "河畔小鎮",
    "dist": 9,
    "danger": 1,
    "spots": 8,
    "loot": {
      "ration": 2,
      "water": 2,
      "wood": 1
    },
    "desc": "農社嘅人話：鎮入面仲有嘢，慢慢攞。",
    "regionId": "north",
    "siteKind": "tenement",
    "lootTable": "home",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 44,
    "requiredVisits": 0,
    "clues": [
      "街坊把可交換物資放在有藍布嘅門口。",
      "鎮上留下嘅人仍在修理共同水井。"
    ],
    "landmark": "街坊把可交換物資放在有藍布嘅門口。",
    "firstVisit": "沿途紀錄 · 河畔小鎮",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "granary",
    "name": "舊糧倉",
    "dist": 12,
    "danger": 1,
    "spots": 8,
    "loot": {
      "seeds": 2,
      "potato": 2
    },
    "desc": "穀倉高高。老鼠好肥——即係有糧。",
    "regionId": "north",
    "siteKind": "granary",
    "lootTable": "farm",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 48,
    "requiredVisits": 0,
    "clues": [
      "穀倉出入簿記錄每家人分配糧食嘅份額。",
      "乾燥層有完整種子袋，下層留畀農社。"
    ],
    "landmark": "穀倉出入簿記錄每家人分配糧食嘅份額。",
    "firstVisit": "沿途紀錄 · 舊糧倉",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "dam",
    "name": "水壩機房",
    "dist": 16,
    "danger": 2,
    "spots": 9,
    "loot": {
      "parts": 2,
      "fuel": 1
    },
    "desc": "水輪機仲慢慢轉。零件同電纜多到搬唔晒。",
    "regionId": "north",
    "siteKind": "dam",
    "lootTable": "ind",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 54,
    "requiredVisits": 1,
    "clues": [
      "水輪機轉速不穩，遠離仍有電嘅線圈。",
      "Simon找到同巴士電池控制器兼容嘅接頭。"
    ],
    "landmark": "水輪機轉速不穩，遠離仍有電嘅線圈。",
    "firstVisit": "沿途紀錄 · 水壩機房",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "fieldlab",
    "name": "農業研究站",
    "dist": 19,
    "danger": 1,
    "spots": 7,
    "loot": {
      "meds": 2,
      "water": 1
    },
    "desc": "種子庫同實驗室，文明留俾未來嘅遺產。",
    "regionId": "north",
    "siteKind": "laboratory",
    "lootTable": "med",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 59,
    "requiredVisits": 1,
    "clues": [
      "種子冷庫改成手動保溫，標籤全部仲在。",
      "研究員留下下一季耐旱品種嘅種植建議。"
    ],
    "landmark": "種子冷庫改成手動保溫，標籤全部仲在。",
    "firstVisit": "沿途紀錄 · 農業研究站",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "northmart",
    "name": "河谷雜貨鋪",
    "dist": 21,
    "danger": 1,
    "spots": 8,
    "loot": {
      "ration": 3,
      "water": 3,
      "voucher": 1
    },
    "desc": "農社啲人成日嚟。貨架執得幾整齊。",
    "regionId": "north",
    "siteKind": "shop",
    "lootTable": "shop",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 62,
    "requiredVisits": 1,
    "clues": [
      "店主在帳簿寫住「遲啲先還都得」。",
      "河谷物資互通，搜索到嘅交換券可以幫鄰居。"
    ],
    "landmark": "店主在帳簿寫住「遲啲先還都得」。",
    "firstVisit": "沿途紀錄 · 河谷雜貨鋪",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "checkpoint",
    "name": "橋頭哨站",
    "dist": 24,
    "danger": 2,
    "spots": 7,
    "loot": {
      "ammo": 3,
      "parts": 1
    },
    "desc": "軍方留低嘅檢查站。沙包後面有嘢。",
    "regionId": "north",
    "siteKind": "checkpoint",
    "lootTable": "mil",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 66,
    "requiredVisits": 2,
    "clues": [
      "沙包後嘅紙條寫住「路已清，帶家人向前」。",
      "彈藥箱仍密封，小心哨亭後面嘅動靜。"
    ],
    "landmark": "沙包後嘅紙條寫住「路已清，帶家人向前」。",
    "firstVisit": "沿途紀錄 · 橋頭哨站",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  },
  {
    "id": "birchwood",
    "name": "白樺林",
    "dist": 27,
    "danger": 1,
    "spots": 6,
    "loot": {
      "herb": 2,
      "water": 3
    },
    "desc": "一片白樺，風一吹成個林都喺度閃。",
    "regionId": "north",
    "siteKind": "birchwood",
    "lootTable": "forest",
    "fuelCost": 0,
    "waterCost": 2,
    "rationCost": 1,
    "minutes": 71,
    "requiredVisits": 2,
    "clues": [
      "樹幹上細小藍點係農社留下嘅回程路標。",
      "Christina話風吹樹葉嘅聲，同以前公園一樣。"
    ],
    "landmark": "樹幹上細小藍點係農社留下嘅回程路標。",
    "firstVisit": "沿途紀錄 · 白樺林",
    "searchLabels": [
      "入口補給",
      "內部儲物",
      "深處封箱"
    ]
  }
];
// Training supply run is separate from the original forty locations.
export const OIL_STATION={id:'oil-station',name:'公路加油站',regionId:'ring',siteKind:'oil-station',danger:2,safe:false,dist:5,minutes:35,requiredVisits:0,loot:{fuel:3,parts:2,ammo:4},description:'駕巴士穿過公路，搜集三處補給，在喪屍包圍前返回巴士。',clues:['便利店、維修間與油庫都留有物資。搜索途中仍會被攻擊。','返回入口巴士才能撤離。先找掩體，再決定是否繼續搜索。'],searchLabels:['便利店補給','維修間零件','後方油庫']};
export const LOCATIONS=Object.fromEntries([...WORLD_LOCATIONS,OIL_STATION].map(l=>[l.id,l]));
export const getWorldLocation=id=>LOCATIONS[id]||null;
export const getWorldRegion=id=>REGIONS.find(r=>r.id===id)||null;
export function getLocationAccess(state,id){const loc=getWorldLocation(id);if(!loc)return {ok:false,reason:'地圖未有這個地點'};const life=state?.freeLife||state||{},ex=life.exploration||{};const visits=ex.visits||{};const visited=WORLD_LOCATIONS.filter(l=>l.regionId===loc.regionId&&Number(visits[l.id]||0)>0).length;const known=(ex.discovered||[]).includes(id)||Number(visits[id]||0)>0;const ok=life.freedom?.openMap===true||known||visited>=loc.requiredVisits;return {ok,reason:ok?'道路可通行': '先勘察本區 '+loc.requiredVisits+' 個不同地點，整理安全路線',requiredVisits:loc.requiredVisits,visited};}
