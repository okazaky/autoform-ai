// Profile data model per requirements §2.2

export interface Field<T> {
  readonly value: T
  readonly enabled: boolean
}

export interface BasicInfo {
  readonly lastName: Field<string>
  readonly firstName: Field<string>
  readonly lastNameKana: Field<string>
  readonly firstNameKana: Field<string>
  readonly lastNameRomaji: Field<string>
  readonly firstNameRomaji: Field<string>
  readonly email: Field<string>
  readonly emailSub: Field<string>
  readonly phone: Field<string>
  readonly phoneMobile: Field<string>
  readonly birthday: Field<string> // ISO 8601 date string
  readonly gender: Field<string>
  readonly nationality: Field<string>
}

export interface AddressInfo {
  readonly postalCode: Field<string>
  readonly prefecture: Field<string>
  readonly city: Field<string>
  readonly town: Field<string>
  readonly building: Field<string>
  readonly addressLine1: Field<string>
  readonly addressLine2: Field<string>
  readonly state: Field<string>
  readonly country: Field<string>
}

export interface WorkInfo {
  readonly company: Field<string>
  readonly department: Field<string>
  readonly title: Field<string>
  readonly companyPhone: Field<string>
  readonly companyEmail: Field<string>
  readonly companyAddress: AddressInfo
  readonly industry: Field<string>
  readonly employeeCount: Field<string>
}

export interface CreditCardInfo {
  readonly number: Field<string>
  readonly name: Field<string>
  readonly expiry: Field<string>
  // CVV is never stored (security policy)
}

export interface BankAccountInfo {
  readonly bankName: Field<string>
  readonly branchName: Field<string>
  readonly accountType: Field<string>
  readonly accountNumber: Field<string>
  readonly accountHolder: Field<string>
}

export interface FinancialInfo {
  readonly creditCard: CreditCardInfo
  readonly bankAccount: BankAccountInfo           // 個人口座
  readonly corporateBankAccount: BankAccountInfo   // 法人口座
}

export interface SocialInfo {
  readonly website: Field<string>
  readonly twitter: Field<string>
  readonly facebook: Field<string>
  readonly linkedin: Field<string>
  readonly github: Field<string>
  readonly instagram: Field<string>
}

export interface Profile {
  readonly id: string
  readonly name: string // profile display name (e.g. "Work", "Personal")
  readonly isDefault: boolean
  readonly domainBindings: readonly string[] // domains bound to this profile
  readonly createdAt: string // ISO 8601
  readonly updatedAt: string // ISO 8601

  readonly basic: BasicInfo
  readonly address: AddressInfo
  readonly work: WorkInfo
  readonly financial: FinancialInfo
  readonly social: SocialInfo
  readonly custom: Readonly<Record<string, Field<string>>>
}

export type ProfileCategory = keyof Pick<
  Profile,
  'basic' | 'address' | 'work' | 'financial' | 'social' | 'custom'
>

export function createEmptyField<T>(value: T): Field<T> {
  return { value, enabled: true }
}

export function createDisabledField<T>(value: T): Field<T> {
  return { value, enabled: false }
}
