/* ==========================================================================
   PARALLAX v4.0 // levels.js
   The merged campaign: 5 chapters, 9 sectors.

     sector-01  Ch1  combat   Thức Giấc
     sector-02  Ch1  rift     Bến Pha            (Phase Platforms + cross switch)
     sector-03  Ch2  combat   Phía Bên Kia
     sector-04  Ch2  rift     Thư Viện Lệch Pha  (Sync Gates A/B + Redirect Laser)
     sector-05  Ch3  combat   Dự Án Bị Lãng Quên (boss SENTINEL-9)
     sector-06  Ch3  rift     Xưởng Đồng Bộ      (Cross-World Switches + gates)
     sector-07  Ch4  combat   Rạn Vỡ
     sector-08  Ch4  rift     Đỉnh Sóng          (all four mechanics)
     sector-09  Ch5  combat   Lựa Chọn Cuối Cùng (boss QUẢN NGỤC + final core)

   Combat arenas come from data/levels.js (the v3 layout). Rift rooms come
   from data/rift-rooms.js. Every level carries `chapter`, `sectorId` and
   `kind`, so save/load and HUD code never depend on the array index.
   ========================================================================== */

import { levels as combatLevels } from './data/levels.js'
import { riftRooms } from './data/rift-rooms.js'

const COMBAT_META = [
  { chapter: 0, sectorId: 'sector-01' },
  { chapter: 1, sectorId: 'sector-03' },
  { chapter: 2, sectorId: 'sector-05' },
  { chapter: 3, sectorId: 'sector-07' },
  { chapter: 4, sectorId: 'sector-09' }
]

const arenas = combatLevels.map((lv, i) => ({
  ...lv,
  ...COMBAT_META[i],
  kind: 'combat',
  chapterTag: i + 1
}))

export const levels = [
  arenas[0],
  riftRooms[0],
  arenas[1],
  riftRooms[1],
  arenas[2],
  riftRooms[2],
  arenas[3],
  riftRooms[3],
  arenas[4]
]

export function levelIndexFor(sectorId, chapter = 0) {
  let i = levels.findIndex(l => l.sectorId === sectorId)
  if (i < 0) i = levels.findIndex(l => l.chapter === chapter)
  return i < 0 ? 0 : i
}

export function chapterOfLevel(index) {
  return levels[index]?.chapter ?? 0
}
