// Field mapping and form analysis types per requirements §4.3

export type FormFieldType =
  | 'text'
  | 'email'
  | 'tel'
  | 'number'
  | 'password'
  | 'url'
  | 'date'
  | 'select'
  | 'textarea'
  | 'radio'
  | 'checkbox'
  | 'hidden'

export interface FormField {
  readonly id: string
  readonly name: string
  readonly type: FormFieldType
  readonly label: string
  readonly placeholder: string
  readonly autocomplete: string
  readonly required: boolean
  readonly options?: readonly SelectOption[] // for select/radio
  readonly surroundingText: string // nearby text context
}

export interface SelectOption {
  readonly value: string
  readonly label: string
}

export interface PageContext {
  readonly url: string
  readonly title: string
  readonly headings: readonly string[]
  readonly formAction: string
}

export type MatchSource = 'autocomplete' | 'name' | 'label' | 'llm'

export interface FieldMapping {
  readonly fieldId: string
  readonly profileKey: string // dot-notation path e.g. "basic.lastName"
  readonly value: string
  readonly confidence: number // 0.0 - 1.0
  readonly source: MatchSource
  readonly reasoning?: string
}

export interface FormAnalysisResult {
  readonly fields: readonly FormField[]
  readonly pageContext: PageContext
  readonly mappings: readonly FieldMapping[]
}
