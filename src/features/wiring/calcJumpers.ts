
import type { PlacedCabinet } from "../wall/types";

export type JumperSummary = {
  len_05: number;
  len_10: number;
  len_15: number;
};

export function calcJumpers(paths: PlacedCabinet[][]): JumperSummary {
  const res: JumperSummary = { len_05: 0, len_10: 0, len_15: 0 };

  const slack = 100;

  for (const path of paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];

      let reach = 0;
      if (a.y_mm === b.y_mm) {
        // horizontal
        reach = a.width_mm / 2 + b.width_mm / 2 + slack;
      } else {
        // vertical
        reach = a.height_mm / 2 + b.height_mm / 2 + slack;
      }

      if (reach <= 650) res.len_05++;
      else if (reach <= 950) res.len_10++;
      else res.len_15++;
    }
  }

  return res;
}
