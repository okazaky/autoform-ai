# 型定義

**ファイル**: `src/types/profile.ts`, `src/types/mapping.ts`, `src/types/cache.ts`

AutoForm AIで使用する全データ型を定義する。

---

## profile.ts - プロファイルデータモデル

### `Field<T>`
各入力項目の値と有効/無効フラグを持つ汎用型。

| フィールド | 型 | 説明 |
|---|---|---|
| `value` | `T` | 項目の値 |
| `enabled` | `boolean` | 自動入力の有効/無効 |

### `Profile`
ユーザーの個人情報を格納するメインデータモデル。

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | `string` | 一意識別子 |
| `name` | `string` | 表示名（例: "仕事用", "個人用"） |
| `isDefault` | `boolean` | デフォルトプロファイルフラグ |
| `domainBindings` | `string[]` | 紐付けドメイン一覧 |
| `createdAt` / `updatedAt` | `string` | ISO 8601タイムスタンプ |
| `basic` | `BasicInfo` | 氏名、メール、電話、生年月日等 |
| `address` | `AddressInfo` | 郵便番号、都道府県、市区町村等 |
| `work` | `WorkInfo` | 会社名、部署、役職等 |
| `financial` | `FinancialInfo` | クレジットカード、銀行口座 |
| `social` | `SocialInfo` | SNSアカウント |
| `custom` | `Record<string, Field<string>>` | ユーザー定義フィールド |

### `ProfileCategory`
`'basic' | 'address' | 'work' | 'financial' | 'social' | 'custom'`

### ヘルパー関数
- `createEmptyField(value)`: enabled=trueのFieldを生成
- `createDisabledField(value)`: enabled=falseのFieldを生成

---

## mapping.ts - フィールドマッピング型

### `FormFieldType`
対応するHTMLフォーム要素の種類。`text | email | tel | number | password | url | date | select | textarea | radio | checkbox | hidden`

### `FormField`
フォームフィールドの解析結果。id, name, type, label, placeholder, autocomplete, required, options（select/radio用）, surroundingText（周辺テキスト）を持つ。

### `PageContext`
ページ情報（url, title, headings, formAction）。

### `FieldMapping`
フィールドとプロファイルキーの対応。fieldId, profileKey（ドット記法）, value, confidence（0.0-1.0）, source（`autocomplete`/`name`/`label`/`llm`）を持つ。

### `FormAnalysisResult`
フォーム解析の最終結果（fields, pageContext, mappings）。

---

## cache.ts - キャッシュ・ユーザー修正型

### `FormCache`
フォーム構造のキャッシュ。

| フィールド | 型 | 説明 |
|---|---|---|
| `formHash` | `string` | フォーム構造のハッシュ値 |
| `url` / `domain` | `string` | ページURL・ドメイン |
| `mappings` | `FieldMapping[]` | マッピング結果 |
| `hitCount` | `number` | キャッシュヒット回数 |
| `createdAt` / `lastUsedAt` | `string` | 作成日時・最終使用日時 |

### `UserCorrection`
ユーザーによるマッピング修正の記録。id, domain, formHash, fieldId, originalProfileKey, correctedProfileKey, correctedValue, createdAtを持つ。

### `CacheStore`
キャッシュと修正履歴の格納コンテナ（caches: `Record<string, FormCache>`, corrections: `UserCorrection[]`）。
