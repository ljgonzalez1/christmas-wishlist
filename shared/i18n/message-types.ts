import type { es } from './messages/es'

/** Every leaf becomes a string: complete dictionaries must have exactly the base dictionary's keys. */
type DeepString<TNode> = { [Key in keyof TNode]: TNode[Key] extends string ? string : DeepString<TNode[Key]> }
export type Messages = DeepString<typeof es>

type DeepPartial<TNode> = { [Key in keyof TNode]?: TNode[Key] extends string ? string : DeepPartial<TNode[Key]> }
/** Regional dictionary: only the texts that differ from its base language (es_MX over es_CL, en_US over en_GB…). */
export type MessageOverrides = DeepPartial<Messages>

type Leaves<TNode, Prefix extends string = ''> = {
  [Key in keyof TNode & string]: TNode[Key] extends string ? `${Prefix}${Key}` : Leaves<TNode[Key], `${Prefix}${Key}.`>
}[keyof TNode & string]

/** Every valid key, e.g. "gift.reserve" or "admin.users.approve". */
export type MessageKey = Leaves<Messages>

export type MessageParams = Record<string, string | number | null | undefined>
