# rule-engine.ts - ルールベースフィールドマッチングエンジン

**ファイル**: `src/background/rule-engine.ts`

フォームフィールドをプロファイルキーに3段階で照合する。autocomplete属性、name/id属性、ラベルテキストの順に優先度を持つ。日本語フォームに対応。

## マッチング優先度

| 段階 | ソース | 信頼度 | 説明 |
|------|--------|--------|------|
| 1 | `autocomplete` | 0.95 | HTML標準のautocomplete属性による完全マッチ |
| 2 | `name` / `id` | 0.80 | name/id属性に対する正規表現マッチ |
| 3 | `label` | 0.70 | ラベルテキストに対する正規表現マッチ |

## 定数マップ

### `AUTOCOMPLETE_MAP`
autocomplete属性値からプロファイルキーへの直接マッピング（21エントリ）。

主要なマッピング:
- `given-name` -> `basic.firstName`、`family-name` -> `basic.lastName`
- `email` -> `basic.email`、`tel` -> `basic.phone`
- `postal-code` -> `address.postalCode`、`organization` -> `work.company`
- `cc-number` -> `financial.creditCard.number`

### `NAME_PATTERNS`
name/id属性に対する正規表現パターン（17パターン）。日本語（姓/名/カナ等）と英語の両方に対応。

カテゴリ:
- **基本情報**: 姓名、カナ、メール、電話、生年月日、性別
- **住所**: 郵便番号、都道府県、市区町村、番地、建物名
- **勤務先**: 会社名、部署、役職

### `LABEL_PATTERNS`
ラベルテキストに対する正規表現パターン（34パターン）。日本語ラベル（姓/名/フリガナ/都道府県等）と英語ラベルの両方に対応。

## 関数一覧

### `matchField(field): MatchResult | null`
- **インプット**: `field: FormField` - フォームフィールド情報
- **アウトプット**: `MatchResult`（profileKey, confidence, source）または `null`
- **説明**: 1つのフィールドに対して3段階マッチングを実行。最初にマッチした結果を返す。

### `matchFields(fields): readonly FieldMapping[]`
- **インプット**: `fields: readonly FormField[]` - フォームフィールド配列
- **アウトプット**: `FieldMapping[]` - マッチ結果の配列（valueは空文字）
- **説明**: 複数フィールドを一括マッチング。マッチしたフィールドのみ結果に含む。

## 内部関数（非公開）

### `matchByAutocomplete(field): MatchResult | null`
- **説明**: `AUTOCOMPLETE_MAP`でautocomplete属性を検索。信頼度0.95。

### `matchByName(field): MatchResult | null`
- **説明**: `NAME_PATTERNS`でname/id属性を正規表現マッチ。信頼度0.80。

### `matchByLabel(field): MatchResult | null`
- **説明**: `LABEL_PATTERNS`でラベルテキストを正規表現マッチ。信頼度0.70。

## 型定義

### `MatchResult`（内部型）

| フィールド | 型 | 説明 |
|---|---|---|
| `profileKey` | `string` | プロファイルキー（ドット記法: `basic.lastName`等） |
| `confidence` | `number` | 信頼度（0.0 - 1.0） |
| `source` | `MatchSource` | マッチソース（`autocomplete` / `name` / `label`） |
