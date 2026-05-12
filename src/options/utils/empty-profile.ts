// Factory for creating empty profile objects

import type { Profile, BasicInfo, AddressInfo, WorkInfo, FinancialInfo, BankAccountInfo, SocialInfo, Field } from '../../types/profile.ts'

function emptyField(value = ''): Field<string> {
  return { value, enabled: true }
}

function disabledField(value = ''): Field<string> {
  return { value, enabled: false }
}

function createEmptyBasicInfo(): BasicInfo {
  return {
    lastName: emptyField(),
    firstName: emptyField(),
    lastNameKana: emptyField(),
    firstNameKana: emptyField(),
    lastNameRomaji: emptyField(),
    firstNameRomaji: emptyField(),
    email: emptyField(),
    emailSub: disabledField(),
    phone: emptyField(),
    phoneMobile: emptyField(),
    birthday: emptyField(),
    gender: emptyField(),
    nationality: emptyField('日本'),
  }
}

function createEmptyAddressInfo(): AddressInfo {
  return {
    postalCode: emptyField(),
    prefecture: emptyField(),
    city: emptyField(),
    town: emptyField(),
    building: emptyField(),
    addressLine1: emptyField(),
    addressLine2: disabledField(),
    state: disabledField(),
    country: emptyField('日本'),
  }
}

function createEmptyWorkInfo(): WorkInfo {
  return {
    company: emptyField(),
    department: emptyField(),
    title: emptyField(),
    companyPhone: emptyField(),
    companyEmail: emptyField(),
    companyAddress: createEmptyAddressInfo(),
    industry: emptyField(),
    employeeCount: disabledField(),
  }
}

function createEmptyBankAccount(): BankAccountInfo {
  return {
    bankName: emptyField(),
    branchName: emptyField(),
    accountType: emptyField(),
    accountNumber: emptyField(),
    accountHolder: emptyField(),
  }
}

function createEmptyFinancialInfo(): FinancialInfo {
  return {
    creditCard: {
      number: emptyField(),
      name: emptyField(),
      expiry: emptyField(),
    },
    bankAccount: createEmptyBankAccount(),
    corporateBankAccount: createEmptyBankAccount(),
  }
}

function createEmptySocialInfo(): SocialInfo {
  return {
    website: emptyField(),
    twitter: emptyField(),
    facebook: emptyField(),
    linkedin: emptyField(),
    github: emptyField(),
    instagram: emptyField(),
  }
}

export function createEmptyProfile(name = ''): Profile {
  return {
    id: crypto.randomUUID(),
    name,
    isDefault: false,
    domainBindings: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    basic: createEmptyBasicInfo(),
    address: createEmptyAddressInfo(),
    work: createEmptyWorkInfo(),
    financial: createEmptyFinancialInfo(),
    social: createEmptySocialInfo(),
    custom: {},
  }
}
