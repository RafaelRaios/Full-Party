import type ptBR from "./pt-BR";

type NestedKeys<T, Prefix extends string = ""> = T extends object
  ? {
      [K in keyof T & string]: T[K] extends object
        ? NestedKeys<T[K], `${Prefix}${K}.`>
        : `${Prefix}${K}`;
    }[keyof T & string]
  : never;

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** Every message key, checked by TypeScript. pt-BR is the source of truth. */
export type MessageKey = NestedKeys<typeof ptBR>;

/** Shape every other catalog must match, key for key. */
export type Messages = Widen<typeof ptBR>;
