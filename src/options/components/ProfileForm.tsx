// Profile create/edit form - All sections

import { useState, useCallback } from 'react'
import type {
  Profile, BasicInfo, AddressInfo, WorkInfo,
  FinancialInfo, SocialInfo, CreditCardInfo, BankAccountInfo,
  Field,
} from '../../types/profile.ts'
import FieldInput, { FieldSelect, BirthdayField } from './FieldInput.tsx'
import { lookupPostalCode } from '../utils/postal-code-lookup.ts'
import { sendMessage } from '../../popup/hooks/useMessaging.ts'

interface ProfileFormProps {
  readonly profile: Profile
  readonly onSave: (profile: Profile) => void
  readonly onCancel: () => void
  readonly isNew?: boolean
}

// === Select options ===

const GENDER_OPTIONS = [
  { value: '男性', label: '男性' },
  { value: '女性', label: '女性' },
  { value: 'その他', label: 'その他' },
  { value: '回答しない', label: '回答しない' },
] as const

const NATIONALITY_OPTIONS = [
  { value: '日本', label: '日本' },
  { value: 'アメリカ', label: 'アメリカ' },
  { value: '中国', label: '中国' },
  { value: '韓国', label: '韓国' },
  { value: 'イギリス', label: 'イギリス' },
  { value: 'フランス', label: 'フランス' },
  { value: 'ドイツ', label: 'ドイツ' },
  { value: 'オーストラリア', label: 'オーストラリア' },
  { value: 'カナダ', label: 'カナダ' },
  { value: 'ブラジル', label: 'ブラジル' },
  { value: 'インド', label: 'インド' },
  { value: 'タイ', label: 'タイ' },
  { value: 'ベトナム', label: 'ベトナム' },
  { value: 'フィリピン', label: 'フィリピン' },
  { value: 'インドネシア', label: 'インドネシア' },
  { value: '台湾', label: '台湾' },
] as const

const PREFECTURE_OPTIONS = [
  '北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県',
  '茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県',
  '新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県',
  '静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県',
  '奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県',
  '徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県',
  '熊本県','大分県','宮崎県','鹿児島県','沖縄県',
].map((p) => ({ value: p, label: p }))

const ACCOUNT_TYPE_OPTIONS = [
  { value: '普通', label: '普通' },
  { value: '当座', label: '当座' },
  { value: '貯蓄', label: '貯蓄' },
] as const

// === Labels ===

const BASIC_TEXT_FIELDS: { key: keyof BasicInfo; label: string; type?: 'text' | 'email' | 'tel'; placeholder?: string }[] = [
  { key: 'lastName', label: '姓' },
  { key: 'firstName', label: '名' },
  { key: 'lastNameKana', label: '姓（カナ）', placeholder: 'ヤマダ' },
  { key: 'firstNameKana', label: '名（カナ）', placeholder: 'タロウ' },
  { key: 'lastNameRomaji', label: '姓（ローマ字）', placeholder: 'REDACTED_LAST' },
  { key: 'firstNameRomaji', label: '名（ローマ字）', placeholder: 'REDACTED_FIRST' },
  { key: 'email', label: 'メールアドレス', type: 'email' },
  { key: 'emailSub', label: 'サブメール', type: 'email' },
  { key: 'phone', label: '電話番号', type: 'tel', placeholder: '[REDACTED_PHONE]' },
  { key: 'phoneMobile', label: '携帯番号', type: 'tel', placeholder: '[REDACTED_MOBILE]' },
]

const ADDRESS_TEXT_FIELDS: { key: keyof AddressInfo; label: string; placeholder?: string }[] = [
  { key: 'postalCode', label: '郵便番号', placeholder: '100-0001' },
  { key: 'city', label: '市区町村' },
  { key: 'town', label: '町名・番地' },
  { key: 'building', label: '建物名・部屋番号' },
  { key: 'addressLine1', label: '住所1（英語）', placeholder: '1-1-1 Chiyoda' },
  { key: 'addressLine2', label: '住所2（英語）' },
  { key: 'state', label: '州/県（海外）' },
]

const WORK_LABELS: Record<string, string> = {
  company: '会社名',
  department: '部署',
  title: '役職',
  companyPhone: '会社電話番号',
  companyEmail: '会社メール',
  industry: '業種',
  employeeCount: '従業員数',
}

const CREDIT_CARD_LABELS: Record<keyof CreditCardInfo, string> = {
  number: 'カード番号',
  name: 'カード名義',
  expiry: '有効期限',
}

const BANK_LABELS: Record<string, string> = {
  bankName: '銀行名',
  branchName: '支店名',
  accountNumber: '口座番号',
  accountHolder: '口座名義',
}

const SOCIAL_LABELS: Record<keyof SocialInfo, string> = {
  website: 'Webサイト',
  twitter: 'X (Twitter)',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  instagram: 'Instagram',
}

// === Helpers ===

type SectionKey = 'basic' | 'address' | 'work' | 'financial' | 'social'

function updateField<S>(section: S, key: keyof S, field: Field<string>): S {
  return { ...section, [key]: field }
}

// === Bank Account Sub-Component ===

function BankAccountSection({
  title,
  account,
  onChange,
}: {
  title: string
  account: BankAccountInfo
  onChange: (account: BankAccountInfo) => void
}) {
  return (
    <>
      <h3 className="text-sm font-semibold text-gray-600 pt-2">{title}</h3>
      <div className="space-y-2">
        <FieldInput
          label={BANK_LABELS.bankName}
          field={account.bankName}
          onChange={(field) => onChange(updateField(account, 'bankName', field))}
        />
        <FieldInput
          label={BANK_LABELS.branchName}
          field={account.branchName}
          onChange={(field) => onChange(updateField(account, 'branchName', field))}
        />
        <FieldSelect
          label="口座種別"
          field={account.accountType}
          options={ACCOUNT_TYPE_OPTIONS}
          onChange={(field) => onChange(updateField(account, 'accountType', field))}
        />
        <FieldInput
          label={BANK_LABELS.accountNumber}
          field={account.accountNumber}
          onChange={(field) => onChange(updateField(account, 'accountNumber', field))}
        />
        <FieldInput
          label={BANK_LABELS.accountHolder}
          field={account.accountHolder}
          onChange={(field) => onChange(updateField(account, 'accountHolder', field))}
        />
      </div>
    </>
  )
}

// === Component ===

export default function ProfileForm({ profile, onSave, onCancel, isNew }: ProfileFormProps) {
  const [name, setName] = useState(profile.name)
  const [basic, setBasic] = useState<BasicInfo>(profile.basic)
  const [address, setAddress] = useState<AddressInfo>(profile.address)
  const [work, setWork] = useState<WorkInfo>(profile.work)
  const [financial, setFinancial] = useState<FinancialInfo>(() => {
    // Migration: ensure corporateBankAccount exists for older profiles
    if (!profile.financial.corporateBankAccount) {
      return {
        ...profile.financial,
        corporateBankAccount: {
          bankName: { value: '', enabled: true },
          branchName: { value: '', enabled: true },
          accountType: { value: '', enabled: true },
          accountNumber: { value: '', enabled: true },
          accountHolder: { value: '', enabled: true },
        },
      }
    }
    return profile.financial
  })
  const [social, setSocial] = useState<SocialInfo>(profile.social)
  const [activeSection, setActiveSection] = useState<SectionKey>('basic')
  const [postalLoading, setPostalLoading] = useState(false)
  const [financialUnlocked, setFinancialUnlocked] = useState(false)
  const [financialPassword, setFinancialPassword] = useState('')
  const [financialPasswordError, setFinancialPasswordError] = useState(false)

  const handlePostalCodeChange = useCallback(async (field: Field<string>) => {
    const newAddress = updateField(address, 'postalCode', field)
    setAddress(newAddress)

    const cleaned = field.value.replace(/-/g, '').replace(/[０-９]/g, (c) =>
      String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 0x30)
    )
    if (cleaned.length !== 7) return

    setPostalLoading(true)
    try {
      const result = await lookupPostalCode(field.value)
      if (result) {
        setAddress((prev) => ({
          ...prev,
          prefecture: { ...prev.prefecture, value: result.prefecture },
          city: { ...prev.city, value: result.city },
          town: { ...prev.town, value: result.town },
        }))
      }
    } finally {
      setPostalLoading(false)
    }
  }, [address])

  function handleSave() {
    if (!name.trim()) return
    onSave({
      ...profile,
      name: name.trim(),
      basic,
      address,
      work,
      financial,
      social,
      updatedAt: new Date().toISOString(),
    })
  }

  const sections: { key: SectionKey; label: string }[] = [
    { key: 'basic', label: '基本情報' },
    { key: 'address', label: '住所' },
    { key: 'work', label: '勤務先' },
    { key: 'financial', label: '決済情報' },
    { key: 'social', label: 'SNS' },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {isNew ? 'プロフィール作成' : 'プロフィール編集'}
        </h2>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
          >
            保存
          </button>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">プロフィール名</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例: 個人用、仕事用"
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      </div>

      {/* Section tabs */}
      <div className="flex border-b overflow-x-auto">
        {sections.map((s) => (
          <button
            key={s.key}
            onClick={() => setActiveSection(s.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
              activeSection === s.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* === 基本情報 === */}
      {activeSection === 'basic' && (
        <div className="space-y-2">
          {BASIC_TEXT_FIELDS.map(({ key, label, type, placeholder }) => (
            <FieldInput
              key={key}
              label={label}
              field={basic[key]}
              type={type}
              placeholder={placeholder}
              onChange={(field) => setBasic(updateField(basic, key, field))}
            />
          ))}
          <BirthdayField
            label="生年月日"
            field={basic.birthday}
            onChange={(field) => setBasic(updateField(basic, 'birthday', field))}
          />
          <FieldSelect
            label="性別"
            field={basic.gender}
            options={GENDER_OPTIONS}
            onChange={(field) => setBasic(updateField(basic, 'gender', field))}
          />
          <FieldSelect
            label="国籍"
            field={basic.nationality}
            options={NATIONALITY_OPTIONS}
            onChange={(field) => setBasic(updateField(basic, 'nationality', field))}
          />
        </div>
      )}

      {/* === 住所 === */}
      {activeSection === 'address' && (
        <div className="space-y-2">
          <div className="relative">
            <FieldInput
              label="郵便番号"
              field={address.postalCode}
              placeholder="100-0001"
              onChange={handlePostalCodeChange}
            />
            {postalLoading && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-blue-500">
                検索中...
              </span>
            )}
          </div>
          <FieldSelect
            label="都道府県"
            field={address.prefecture}
            options={PREFECTURE_OPTIONS}
            onChange={(field) => setAddress(updateField(address, 'prefecture', field))}
          />
          {ADDRESS_TEXT_FIELDS.filter((f) => f.key !== 'postalCode').map(({ key, label, placeholder }) => (
            <FieldInput
              key={key}
              label={label}
              field={address[key]}
              placeholder={placeholder}
              onChange={(field) => setAddress(updateField(address, key, field))}
            />
          ))}
          <FieldSelect
            label="国"
            field={address.country}
            options={NATIONALITY_OPTIONS}
            onChange={(field) => setAddress(updateField(address, 'country', field))}
          />
        </div>
      )}

      {/* === 勤務先 === */}
      {activeSection === 'work' && (
        <div className="space-y-2">
          {(['company', 'department', 'title', 'companyPhone', 'companyEmail', 'industry', 'employeeCount'] as const).map((key) => (
            <FieldInput
              key={key}
              label={WORK_LABELS[key]}
              field={work[key]}
              type={key === 'companyEmail' ? 'email' : key === 'companyPhone' ? 'tel' : 'text'}
              onChange={(field) => setWork(updateField(work, key, field))}
            />
          ))}
        </div>
      )}

      {/* === 決済情報 === */}
      {activeSection === 'financial' && (
        <div className="space-y-4">
          {!financialUnlocked ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-6">
              <div className="flex items-center gap-2 mb-3">
                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <h3 className="font-semibold text-amber-800">決済情報の保護</h3>
              </div>
              <p className="text-sm text-amber-700 mb-4">
                決済情報の閲覧・編集にはマスターパスワードの再入力が必要です。
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={financialPassword}
                  onChange={(e) => {
                    setFinancialPassword(e.target.value)
                    setFinancialPasswordError(false)
                  }}
                  placeholder="マスターパスワード"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm
                    focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      sendMessage({ type: 'UNLOCK', password: financialPassword })
                        .then(() => {
                          setFinancialUnlocked(true)
                          setFinancialPassword('')
                        })
                        .catch(() => setFinancialPasswordError(true))
                    }
                  }}
                />
                <button
                  onClick={() => {
                    sendMessage({ type: 'UNLOCK', password: financialPassword })
                      .then(() => {
                        setFinancialUnlocked(true)
                        setFinancialPassword('')
                      })
                      .catch(() => setFinancialPasswordError(true))
                  }}
                  className="rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-700 transition-colors"
                >
                  解錠
                </button>
              </div>
              {financialPasswordError && (
                <p className="mt-2 text-sm text-red-600">パスワードが正しくありません</p>
              )}
            </div>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-gray-600">クレジットカード</h3>
              <div className="space-y-2">
                {(Object.keys(CREDIT_CARD_LABELS) as Array<keyof CreditCardInfo>).map((key) => (
                  <FieldInput
                    key={key}
                    label={CREDIT_CARD_LABELS[key]}
                    field={financial.creditCard[key]}
                    placeholder={key === 'number' ? '4*** **** **** ****' : key === 'expiry' ? 'MM/YY' : ''}
                    onChange={(field) => setFinancial({
                      ...financial,
                      creditCard: updateField(financial.creditCard, key, field),
                    })}
                  />
                ))}
              </div>

              <BankAccountSection
                title="個人口座"
                account={financial.bankAccount}
                onChange={(account) => setFinancial({ ...financial, bankAccount: account })}
              />

              <BankAccountSection
                title="法人口座"
                account={financial.corporateBankAccount}
                onChange={(account) => setFinancial({ ...financial, corporateBankAccount: account })}
              />
            </>
          )}
        </div>
      )}

      {/* === SNS === */}
      {activeSection === 'social' && (
        <div className="space-y-2">
          {(Object.keys(SOCIAL_LABELS) as Array<keyof SocialInfo>).map((key) => (
            <FieldInput
              key={key}
              label={SOCIAL_LABELS[key]}
              field={social[key]}
              placeholder={key === 'website' ? 'https://...' : `@username`}
              onChange={(field) => setSocial(updateField(social, key, field))}
            />
          ))}
        </div>
      )}
    </div>
  )
}
