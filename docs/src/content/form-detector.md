# form-detector.ts - フォーム検出モジュール

**ファイル**: `src/content/form-detector.ts`

ページ上のすべての入力可能なフォームフィールドを検出する。`<form>` 要素内のフィールドと、`<form>` 外に存在する孤立フィールド（orphan fields）の両方を処理する。

## 依存関係

- `../types/mapping.ts` - `FormFieldType` 型

## 定数

### `FILLABLE_TYPES`

入力可能とみなすinput type一覧:
`text`, `email`, `tel`, `number`, `url`, `date`, `password`, `search`, `month`, `week`, `time`, `datetime-local`

### `EXCLUDED_TYPES`

除外するinput type一覧:
`hidden`, `submit`, `button`, `image`, `reset`, `file`

## 関数一覧

### `detectForms(root?): readonly DetectedForm[]`

- **インプット**: `root: Document | HTMLElement` - 検索ルート要素（デフォルト: `document`）
- **アウトプット**: `readonly DetectedForm[]` - 検出されたフォーム配列
- **説明**: ルート要素配下のすべての入力可能フィールドを検出し、親 `<form>` 要素ごとにグルーピングする。

#### 処理フロー

1. `<form>` 要素を全取得
2. 各 `<form>` 内の `input`, `select`, `textarea` を走査:
   - `disabled` 属性のある要素はスキップ
   - `EXCLUDED_TYPES` に該当する input はスキップ
   - 非表示（`display: none`, `visibility: hidden`, `hidden` 属性）はスキップ
   - `data-af-id` を付与して管理（IDがない要素用）
   - `formIndex` にフォームのインデックスを設定
3. `<form>` 外の孤立フィールドを収集:
   - 既に処理済みの要素はスキップ
   - `formIndex: -1` で識別
4. フィールドが1つ以上ある `DetectedForm` のみ結果に含む

### `getAllFieldElements(forms): readonly HTMLElement[]`

- **インプット**: `forms: readonly DetectedForm[]` - 検出済みフォーム配列
- **アウトプット**: `readonly HTMLElement[]` - 全フィールドのDOM要素のフラット配列
- **説明**: `DetectedForm` 配列から全フィールドの `element` を抽出してフラットな配列として返す。

### `getFieldId(el): string`（エクスポート）

- **インプット**: `el: HTMLElement` - フォームフィールド要素
- **アウトプット**: `string` - 要素のID（`el.id` または `data-af-id` 属性値）
- **説明**: フィールドの一意識別子を返す。`id` 属性を優先し、なければ `data-af-id` を使用。

### `isVisible(el): boolean`（エクスポート）

- **インプット**: `el: HTMLElement` - 対象DOM要素
- **アウトプット**: `boolean` - 表示状態
- **説明**: 要素が視覚的に表示されているか判定。`getComputedStyle` で `display: none` / `visibility: hidden` をチェックし、`hidden` 属性も確認する。

## 内部関数（非公開）

### `getFieldType(el): FormFieldType | null`

- **説明**: DOM要素からフィールドタイプを判定。`HTMLSelectElement` → `'select'`、`HTMLTextAreaElement` → `'textarea'`、`HTMLInputElement` → input typeに基づく判定。`EXCLUDED_TYPES` に該当するものは `null` を返す。未知の input type は `'text'` にフォールバック。

### `assignFieldId(el, index): void`

- **説明**: `id` 属性を持たない要素に `data-af-id="af-field-{index}"` を付与する。

## 型定義

### `DetectedField`

| フィールド | 型 | 説明 |
|---|---|---|
| `element` | `HTMLElement` | フォームフィールドのDOM要素 |
| `type` | `FormFieldType` | フィールドタイプ |
| `formIndex` | `number` | 所属する `<form>` のインデックス（孤立フィールドは `-1`） |

### `DetectedForm`

| フィールド | 型 | 説明 |
|---|---|---|
| `formElement` | `HTMLFormElement \| null` | 親 `<form>` 要素（孤立フィールドグループは `null`） |
| `fields` | `readonly DetectedField[]` | 検出されたフィールド配列 |
