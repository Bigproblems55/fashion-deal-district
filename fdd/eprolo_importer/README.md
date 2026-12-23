To import matching products **11 through 13**, inclusive:

```sh
npm run eprolo:import -- sneakers 10 -20 --subcategory 63 # Category 20 is shoes & bags category 63 is sneakers
npm run eprolo:import -- sneakers 11-13 -20 --subcategory 63
npm run hertwill:import -- --start 31 --count 10 
```

Here `-20` means `--category 20`, and `--subcategory 63` narrows that category to sneakers and casual shoes. Positions count distinct matching products in current catalog order, not individual images. Each selected product keeps its full gallery. Existing or unusable products are skipped without going past position 13. Add `--dry-run` to preview without uploading or saving.

npm run eprolo:import -- "running shoes" 10
or with subcategory
npm run eprolo:import -- sneakers 10 --subcategory 63


	Category	Subcategories (# – contents)
9	Phones & accessories	31 phone stands/chargers · 36 phone & laptop cases · 38 power banks · 122 cable/desk holders · 162 iPhone cases & chargers
10	Car & motorcycle	76 car door logo lights · 77 battery chargers/inflators · 78 TPMS sensors & testers · 79 car cleaning · 82 car interior (mats, sunshades) · 83 car accessories · 80 OBD diagnostic tools
11	Jewelry & accessories	32 bag charms/hair clips · 33 rings · 47 necklaces · 48 earrings · 49 watches · 50 bracelets · 51 keychains/body chains · 131 beads & watch boxes · 138 bridal headpieces
13	Electronics	39 cameras & fill lights · 40 speakers · 41 smart home gadgets · 42 Bluetooth earphones & night lights · 43 smart watches · 44 earbuds · 45 telescopes/misc · 46 projectors · 124 laptop/tablet stands · 126 monitor arms · 130 cables & chargers
15	Home & garden	109 lamps & night lights · 110 massagers · 111 bathroom · 112 kitchen tools · 115 kitchen appliances & tableware · 116 radios & security cameras · 117 cleaning · 119 mahjong & pest control · 120 pillows & crafts · 127 home gadgets · 128 cat & dog supplies · 134 garden & plant covers · 140 home decor · 144 leather goods & closet · 145 Christmas ornaments · 148 pillowcases & sofa covers · 163 kids drawing boards & misc
19	Health & beauty	84 adult products · 86 wigs · 87 makeup · 88 skincare & soap · 89 essential oils · 90 face serums · 91 shavers · 92 hair & bath care · 93 personal care devices · 129 supplements & health devices
20	Shoes & bags	55 handbags · 56 men's bags · 57 wallets & coin purses · 58 backpacks · 61 leather wallets · 62 tool & laptop bags · 63 sneakers & casual shoes · 64 boots, slippers, heels, other footwear · 65 insoles & shoe covers · 154 travel & luggage bags · 166 baby shoes & kids bags
21	Kids & baby	95 baby clothes & towels · 97 baby feeding · 98 maternity · 99 baby sleep & carriers · 100 toys & squishies · 149 car seats & kids costumes · 150 boys' clothes · 165 Christmas kids' sets
24	Clothing	37 crew-neck hoodies · 104 women's tops & knitwear · 106 hooded sweatshirts · 108 jeans & pants · 155 cardigans · 157 sweaters · 158 shirts & sets · 159 stockings & lingerie · 160 hats & sunglasses · 161 men's streetwear pants · 164 wide-leg pants
26	Sports & outdoors	66 rain gear & travel · 67 bike & fishing gear · 68 swimwear & diving · 69 fitness equipment · 70 tactical bags · 71 fishing · 72 camping · 73 climbing & sports protection · 74 night vision & sights · 75 outdoor lights · 139 games (fencing, backgammon, pool) · 141 golf · 142 camping gear & umbrellas · 143 tennis camera mounts · 146 tennis & badminton · 147 table tennis · 153 ski & skateboard
28	Pets	171 dog harnesses, leashes, clothes
127	Women's handbags	—
128	Home decor & storage	—
129	Mugs & cups	—
130	Travel & sleep gadgets	—
132	Baby diaper bags	—
140	Socks & novelty shoes	—
143	Men's clothing	—
144	Mixed (hooks, hair clips, bags, dresses)	—
145	Pet care (bandages, raincoats, water dispensers)	—
148	Hats & caps	—
149	Swimwear & lingerie	—
150	Girls' & kids' clothing

Some numbers (127–150) exist as both a main category and a subcategory, with different products in each. For example, main category 127 is handbags, but subcategory 127 (under 15) is home gadgets. So check whether a number is being used as a main category or a subcategory.

For a shoe store, the useful ones are 63 (sneakers and casual shoes), 64 (boots, slippers, heels), 140 (socks and novelty shoes) and 166 (baby shoes).

Use both category and subcategory to narrow the search.