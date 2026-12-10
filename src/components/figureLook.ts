import type { Coat, Item, Sock, Trouser } from "../data/wardrobe";
import type { Person } from "../logic/person";

export type FigureLook = {
  trousers: Trouser | null;
  tee: Item | null;
  knit: Item | null;
  fleece: Item | null;
  coat: Coat | null;
  hat: Item | null;
  shoe: Item | null;
  sock: Sock | null;
};

export function figureKey(look: FigureLook, person: Person): string {
  const id = (item: Item | Coat | Sock | Trouser | null) => item?.id ?? "";
  return JSON.stringify({
    person,
    trousers: id(look.trousers),
    tee: id(look.tee),
    knit: id(look.knit),
    fleece: id(look.fleece),
    coat: id(look.coat),
    hat: id(look.hat),
    shoe: id(look.shoe),
    sock: id(look.sock),
  });
}
