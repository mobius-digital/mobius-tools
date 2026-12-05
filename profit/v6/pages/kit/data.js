/* Sample numbers for the kit sheet: the app's sample world (fictional brands), shaped like a golf store's holiday
   season so every chart reads true. The published review copy swaps in a real snapshot kept outside git: client
   numbers never live in the repo. Store sales = online store sales minus tax; spend = all ad spend; attribution =
   Triple Whale last platform click. */
export const AS_OF = '2026-12-05T11:12:00-06:00';
export const BRAND = 'Northlake Golf';
export const SOURCE = 'sample numbers (fictional brands)';
export const FROM = '2026-10-06';
/* daily, Oct 6 to Dec 4 (60 days) */
export const SALES = [998,784,587,2174,645,2152,400,1510,1257,1682,783,565,1333,1216,677,369,825,1270,1520,851,552,1738,2144,1252,1548,1432,3098,3090,931,1690,1818,2099,1440,1835,2044,2447,1025,872,733,1248,1456,1023,1271,1478,1535,2825,1778,749,1043,3283,6881,6088,18866,10806,8550,10953,7925,8257,11625,10132];
export const SPEND = [484,501,547,436,442,550,515,485,587,521,484,500,576,597,590,688,641,632,660,717,830,1088,856,847,578,1004,1147,1084,1081,707,1546,1499,1481,1785,1490,1297,1133,1054,1043,1070,681,1162,545,585,498,519,376,484,395,574,1209,1835,5544,3414,2118,2189,2652,2460,3212,4616];
export const ORDERS = [6,6,3,9,4,8,4,8,10,8,5,3,7,7,4,4,8,6,8,4,5,8,10,6,7,10,20,20,7,9,9,13,6,17,7,22,6,6,4,8,6,7,7,8,9,22,11,8,8,20,38,30,92,66,49,76,69,62,106,87];
export const EMAIL = [74,571,216,644,448,163,86,0,126,329,5,192,586,378,388,61,589,343,107,0,101,407,749,0,550,371,303,378,0,399,669,499,410,348,455,277,163,295,72,691,273,464,536,694,1081,771,136,278,522,2458,2406,2456,4360,2400,2347,2519,1391,733,533,1306];
/* Dec 4 by hour */
export const HOUR_SALES = [283,0,0,172,194,0,125,829,529,771,670,510,202,1387,134,467,688,852,1199,638,857,560,475,267];
export const HOUR_SPEND = [14,13,26,45,90,155,234,267,205,176,225,229,212,287,300,237,312,312,274,192,116,71,52,23];
/* Dec 4 */
export const FUNNEL = [{ label: 'Visitors', value: 4210 }, { label: 'Sessions', value: 3302 }, { label: 'Added to cart', value: 201 }, { label: 'Orders', value: 66 }];
/* Meta credited sales, last 30 days */
/* ad spend by platform, last 60 days */
export const PLATFORM_60 = { meta: 45720, google: 13115 };
export const META_TW_30 = 58120;
/* last 7 days, every brand */
export const BRANDS_7D = [
  { name: 'Northlake Golf', spend: 14630, sales: 214, rev: 33980, goal: 2.5 },
  { name: 'Summit Sticks', spend: 13210, sales: 471, rev: 27860, goal: 2.5 },
  { name: 'Tallgrass Apparel', spend: 12480, sales: 196, rev: 21390, goal: 2.5 },
  { name: 'Harbor Tee Co', spend: 4590, sales: 66, rev: 9480, goal: 2.5 },
  { name: 'Ridgeline Grips', spend: 2470, sales: 78, rev: 4650, goal: 3.0 },
  { name: 'Fairway Kids', spend: 1450, sales: 17, rev: 2190, goal: 2.5 },
];
