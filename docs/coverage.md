# Coverage on fifteen published GTFS-Flex feeds

This page reports one measurement: the bridge run, unchanged, over fifteen GTFS-Flex feeds published in the catalogue of the Public Transportation Open Data Center, retrieved on 2026-11-28. It reports what happened, including where the bridge stops. It is a test of this tool on these feeds, not a statement about the feeds' quality and not a claim about any other feed.

## Result in brief

- **Lift.** The bridge accepts 14 of the 15 feeds. It refuses one, with a stated reason (below).
- **Schema.** All 14 lifted documents validate against the MSD schema v0.1.0 (release v0.1.2).
- **Round trip.** All 14 round trips back to GTFS-Flex run through. Their differences are recorded per file (below).
- **Canonical GTFS validator (v8.0.1).** No error in any of the 14 generated feeds, and no error in any of their 14 sources. The generated feeds carry 568 warnings, all of one type (`mixed_case_recommended_field`). The source feeds carry 570 notices, 548 of them warnings of that same type.
- **Service card.** The card is built for the bundled reference feed only. On these feeds the card generator stops for all 14 lifted documents (below).
- **Date exceptions.** In two feeds the lift drops 41 date exceptions that the model can carry (below).

## Per feed

| # | Dataset | sha256 (first 12) | `feed_version` | Lift | Services | Round trip | Validator errors (source / generated) |
|---|---|---|---|---|---|---|---|
| 01 | Goshogawara City AI-powered on-demand transportation service "Goshokuru" | `1291137576e2` | 20260731 | refused: `multi_group_route` | — | not run | not run |
| 02 | Maebashi City On-Demand Transport | `b35b7053ebcd` | 20260902 | accepted | 3 | runs | 0 / 0 |
| 03 | Hakuba Night Demand Taxi | `1c7536605828` | 20261123 | accepted | 1 | runs | 0 / 0 |
| 04 | Fukuchi Town Reservation-Based Shared Bus "Fukuru Bus" | `062d3a0eee70` | 20260902 | accepted | 1 | runs | 0 / 0 |
| 05 | Umi Town AI On-Demand Bus "KNOWROUTE Umi" | `5d176f34dd6c` | 20260911 | accepted | 1 | runs | 0 / 0 |
| 06 | Munakata City On-Demand Bus "KNOWROUTE" | `d784e76ce8c8` | 20260911 | accepted | 1 | runs | 0 / 0 |
| 07 | Hakuba Village On-Demand Taxi "Fure AI" | `c4e243754c9b` | 20260911 | accepted | 1 | runs | 0 / 0 |
| 08 | Kinokawa City Demand Shared Transportation "Norinori Transportation" | `fb3b76b1bb5a` | 20260731 | accepted | 3 | runs | 0 / 0 |
| 09 | Annaka City AI Shin-Kotsu "Annacar" | `7f11b243379d` | 20260731 | accepted | 2 | runs | 0 / 0 |
| 10 | Tomioka City Demand Type Shuttle Taxi "Ai Taku" | `def65861f36f` | 20260731 | accepted | 1 | runs | 0 / 0 |
| 11 | Showa Village AI On-Demand Bus "Veggie Bus" | `6326347b8905` | 20260731 | accepted | 1 | runs | 0 / 0 |
| 12 | Tamamura Town On-Demand Taxi "Tama GO" | `0f96ebebbc1e` | 20260731 | accepted | 1 | runs | 0 / 0 |
| 13 | Sakai City On-Demand Transportation "Etaku" | `22eb3a2646e1` | 20260731 | accepted | 3 | runs | 0 / 0 |
| 14 | Hirakawa City Demand Responsive Transportation "Norassa" | `3776106b6af9` | 20260731 | accepted | 1 | runs | 0 / 0 |
| 15 | Kawagoe City Demand-Oriented Transportation "Kawamaru" | `520a6e5b9cd7` | 20260911 | accepted | 3 | runs | 0 / 0 |

Full hashes are listed under *Data and attribution*.

## The refusal

Feed 01 has two routes whose trips run between two different location groups (routes 2 and 3). The bridge refuses the feed at the first of them and writes nothing:

> msd-flex-bridge: refused — Route "2" references 2 location groups; merging them would assert a service area the feed does not state, and splitting the route would invent service identities it does not carry.

This is the behaviour the fence is built for. The refusal is the result. The bridge was not changed to accept the feed.

## What differs in the round trip

The differences are of the kinds classified for the reference feed in [`roundtrip.md`](roundtrip.md):
- regenerated identifiers;
- columns the generated feed does not carry;
- the short route name, where a feed sets one (02, 04).

One kind is new, the date exceptions of feeds 06 and 12. In both, `calendar_dates.txt` exists only on the original side.

## Limits

**The fifteen feeds are not fifteen independent tests.** Thirteen of them have identical column sets in every file. The other two (02, 04) differ, and share line endings and an extra stop-name column. The number of independent producers is well below fifteen. The catalogue lists the fifteen datasets under five organisations. Feeds 02 and 04 are listed under the same organisation.

**Date exceptions in feeds 06 and 12.** In two feeds the lift drops 41 date exceptions that the model can carry:
- On 31 dates the feed substitutes another timetable.
- On 10 dates no service runs.

The lifted document states the regular hours on the 31 dates and service on the 10. The residual register wrongly records these dates as a model gap. The model can express every one of them: the 10 as `closed: true`, the 31 as an exception with `start` and `end`. The cause is the lift's merge rule for date exceptions, which writes an exception only when all merged calendars agree. This is a known defect. It is recorded and not changed in this release.

**Booking information.** Every booking rule in the fifteen feeds states a notice period. None carries `phone_number`, `booking_url`, `info_url` or `message`; the columns are absent. GTFS-Flex provides these fields as optional fields. The lifted documents therefore declare no booking channel. Two register statements are worded for the reference feed and do not fit these feeds literally: `per_channel_booking_metadata` and `web_booking_channel`.

**Service card.** Measured at commit `ef0778d`, the card generator stops for all 14 lifted documents:
- five (02, 08, 09, 13, 15) have more than one service, and the card stops at a named check;
- nine (03–07, 10–12, 14) declare no booking channel, and the card stops with an unhandled error.

The card code changed after that commit. The card was not measured again at v0.1.0.

## How it was measured

- **Code.** Commit `ef0778d`. The files that read, fence, lift, validate and round-trip are unchanged between `ef0778d` and v0.1.0. The card code is not.
- **Lift.** `node src/cli.js lift <feed.zip> -o msd.json --residuals residuals.json --diagnostics diagnostics.json`, one run per feed.
- **Round trip, validator, card.** `npm run roundtrip`, `npm run check:gtfs` and `npm run card`. These scripts read the bundled reference feed from its fixture path, so for this measurement each feed was placed at that path, in a scratch copy of the repository that was never committed.
- **Validator.** gtfs-validator v8.0.1; its sha256 is checked by the script on every run. The script derives the validation date (from `feed_version`) and the country code from each feed.
- **Data.** No feed data is in this repository. This page reports results only.
- **Process.** The expected outcome for every feed was written down in an internal record before the run.

## Data and attribution

All fifteen datasets are published under the Creative Commons Attribution 4.0 International licence (CC BY 4.0). Their catalogue entries mark them as published for a limited period. The links may stop working after that period. The sha256 identifies each file. This page reports measurements on them; it does not redistribute them.

Credit, in the form the catalogue asks for:

This measurement uses the following copyrighted material with modifications.

- MONET Technologies, Goshogawara City AI-powered on-demand transportation service "Goshokuru", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- Mirai Share, Maebashi City On-Demand Transport, Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- SWAT Mobility, Hakuba Night Demand Taxi, Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- Mirai Share, Fukuchi Town Reservation-Based Shared Bus "Fukuru Bus", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- Next Mobility, Umi Town AI On-Demand Bus "KNOWROUTE Umi", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- Next Mobility, Munakata City On-Demand Bus "KNOWROUTE", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- SWAT Mobility, Hakuba Village On-Demand Taxi "Fure AI", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Kinokawa City Demand Shared Transportation "Norinori Transportation", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Annaka City AI Shin-Kotsu "Annacar", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Tomioka City Demand Type Shuttle Taxi "Ai Taku", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Showa Village AI On-Demand Bus "Veggie Bus", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Tamamura Town On-Demand Taxi "Tama GO", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Sakai City On-Demand Transportation "Etaku", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- MONET Technologies, Hirakawa City Demand Responsive Transportation "Norassa", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)
- JUNPUZI, Kawagoe City Demand-Oriented Transportation "Kawamaru", Creative Commons License Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/deed.en)

| # | Dataset | Organisation in the catalogue | Catalogue page | Licence | sha256 |
|---|---|---|---|---|---|
| 01 | Goshogawara City AI-powered on-demand transportation service "Goshokuru" | MONET Technologies | [`monet_goshogawara_goshokuru`](https://ckan.odpt.org/dataset/monet_goshogawara_goshokuru) | CC BY 4.0 | `1291137576e24604f98c884bc5fb6bf899dcb56b655cf1e186fb6a561de7ed1c` |
| 02 | Maebashi City On-Demand Transport | Mirai Share | [`miraishare_maebashi_demand`](https://ckan.odpt.org/dataset/miraishare_maebashi_demand) | CC BY 4.0 | `b35b7053ebcd786d228107e43ab6cb2640d82096ac4b24341a038292967db95e` |
| 03 | Hakuba Night Demand Taxi | SWAT Mobility | [`swat_hakuba_demand_taxi`](https://ckan.odpt.org/dataset/swat_hakuba_demand_taxi) | CC BY 4.0 | `1c75366058285224829ae978b2ffd1dfae9ea2f76329942dee12eb307fa40003` |
| 04 | Fukuchi Town Reservation-Based Shared Bus "Fukuru Bus" | Mirai Share | [`miraishare_fukuchi_fukurubus`](https://ckan.odpt.org/dataset/miraishare_fukuchi_fukurubus) | CC BY 4.0 | `062d3a0eee70badaaf52c7bdeea1311b4c9411fe76b33060ef93591bb6c3c757` |
| 05 | Umi Town AI On-Demand Bus "KNOWROUTE Umi" | Next Mobility | [`nextmobility_umi_knowroute`](https://ckan.odpt.org/dataset/nextmobility_umi_knowroute) | CC BY 4.0 | `5d176f34dd6cbd47a888c5ee8b5258f8d871c11e68d9396c87f12dc427302e32` |
| 06 | Munakata City On-Demand Bus "KNOWROUTE" | Next Mobility | [`munakata-city-on-demand-bus-knowroute`](https://ckan.odpt.org/dataset/munakata-city-on-demand-bus-knowroute) | CC BY 4.0 | `d784e76ce8c80728776ff3f6d83dab5b0bd8c95320ff79c8293298f65e265ed3` |
| 07 | Hakuba Village On-Demand Taxi "Fure AI" | SWAT Mobility | [`ai-hakuba-village-on-demand-taxi-fure-ai`](https://ckan.odpt.org/dataset/ai-hakuba-village-on-demand-taxi-fure-ai) | CC BY 4.0 | `c4e243754c9be03dc857f290aa862456864fbc07ad13caab666d7c216f9e1f11` |
| 08 | Kinokawa City Demand Shared Transportation "Norinori Transportation" | MONET Technologies | [`kinokawa-city-demand-shared-transportation-norinori-transportation`](https://ckan.odpt.org/dataset/kinokawa-city-demand-shared-transportation-norinori-transportation) | CC BY 4.0 | `fb3b76b1bb5a702f31fb366dc4237d23c0bee570d16aa1b9dd8bb933523bb5b9` |
| 09 | Annaka City AI Shin-Kotsu "Annacar" | MONET Technologies | [`monet_annaka_ai_shinkotsu`](https://ckan.odpt.org/dataset/monet_annaka_ai_shinkotsu) | CC BY 4.0 | `7f11b243379d6f6b122386527396b12883795f49f4be6ac385abc725d6050ff3` |
| 10 | Tomioka City Demand Type Shuttle Taxi "Ai Taku" | MONET Technologies | [`monet_tomioka_ai_taku`](https://ckan.odpt.org/dataset/monet_tomioka_ai_taku) | CC BY 4.0 | `def65861f36f373f9735e21f0cddb0b31b7fba4ef4dec0ba3ea0fd9fd72e634a` |
| 11 | Showa Village AI On-Demand Bus "Veggie Bus" | MONET Technologies | [`ai-showa-village-ai-on-demand-bus-veggie-bus`](https://ckan.odpt.org/dataset/ai-showa-village-ai-on-demand-bus-veggie-bus) | CC BY 4.0 | `6326347b890522c0cb3350c5714002b75f9ca8b0e7a4511697cc38a1d2aa5e11` |
| 12 | Tamamura Town On-Demand Taxi "Tama GO" | MONET Technologies | [`go-tamamura-town-on-demand-taxi-tama-go`](https://ckan.odpt.org/dataset/go-tamamura-town-on-demand-taxi-tama-go) | CC BY 4.0 | `0f96ebebbc1e020a3ff9acc906b521c452c95cc92a7f97bf7facc464291c25ba` |
| 13 | Sakai City On-Demand Transportation "Etaku" | MONET Technologies | [`sakai-city-on-demand-transportation-etaku`](https://ckan.odpt.org/dataset/sakai-city-on-demand-transportation-etaku) | CC BY 4.0 | `22eb3a2646e1c30d17a7770b5453c6560653dad9f5bd8a402048c2ba20de8801` |
| 14 | Hirakawa City Demand Responsive Transportation "Norassa" | MONET Technologies | [`monet_hirakawa_norassa`](https://ckan.odpt.org/dataset/monet_hirakawa_norassa) | CC BY 4.0 | `3776106b6af9ad5c5fbbbbbfdb6c3d6a456a94fcedc33a3387468f595cd54b57` |
| 15 | Kawagoe City Demand-Oriented Transportation "Kawamaru" | JUNPUZI | [`junpuzi_kawagoe_kawamaru`](https://ckan.odpt.org/dataset/junpuzi_kawagoe_kawamaru) | CC BY 4.0 | `520a6e5b9cd769adf261bfb8eba06c20d66169a05a83b54eb3cb86b1fc1c60fc` |

Catalogue pages retrieved 2026-12-03. The bundled reference feed and its attribution are described in [`../test/fixtures/mizuho/ATTRIBUTION.md`](../test/fixtures/mizuho/ATTRIBUTION.md).
