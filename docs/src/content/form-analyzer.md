# form-analyzer.ts - フォームフィールド解析モジュール

**ファイル**: `src/content/form-analyzer.ts`

DOM要素から構造化された `FormField` メタデータを抽出する。ラベル検出は5段階の戦略で行い、日本語フォームにも対応。ページコンテキスト収集とフォーム構造のハッシュ計算も担当する。

## 依存関係

- `../types/mapping.ts` - `FormField`, `FormFieldType`, `PageContext`, `SelectOption` 型
- `./form-detector.ts` - `getFieldId`, `DetectedForm` 型

## 関数一覧

### `analyzeField(element): FormField`

- **インプット**: `element: HTMLElement` - フォームフィールドのDOM要素
- **アウトプット**: `FormField` - 構造化されたフィールドメタデータ
- **説明**: 単一のフォームフィールド要素を解析し、id, name, type, label, placeholder, autocomplete, required, surroundingText（および select の場合は options）を抽出する。`HTMLInputElement`, `HTMLSelectElement`, `HTMLTextAreaElement` それぞれに対応。未知の要素はフォールバック処理で属性ベースの情報を返す。

### `analyzeDetectedForms(detectedForms): readonly FormField[]`

- **インプット**: `detectedForms: readonly DetectedForm[]` - `detectForms()` の結果
- **アウトプット**: `readonly FormField[]` - 全フィールドの `FormField` 配列
- **説明**: 検出済みフォーム配列の全フィールドに対して `analyzeField()` を適用し、フラットな配列として返す。

### `analyzePageContext(): PageContext`

- **インプット**: なし（`document` から直接取得）
- **アウトプット**: `PageContext` - ページコンテキスト情報
- **説明**: 現在のページから URL、タイトル、見出し（h1, h2, h3）、フォームアクションを抽出する。LLM へのコンテキスト提供に使用。

### `computeFormHash(fields): Promise<string>`

- **インプット**: `fields: readonly FormField[]` - 解析済みフィールド配列
- **アウトプット**: `Promise<string>` - SHA-256 ハッシュ文字列（16進数表記）
- **説明**: フィールド構造（name, type, label, autocomplete）をJSON化し、`crypto.subtle.digest('SHA-256')` でハッシュ化する。キャッシュキーとして使用。同じフォーム構造であれば同一のハッシュを生成する。

## 内部関数（非公開）

### `findLabel(el): string`

- **説明**: フォーム要素のラベルテキストを5段階の戦略で検出する。

| 優先度 | 戦略 | 説明 |
|---|---|---|
| 1 | `<label for="id">` | id属性に一致する `<label>` 要素のテキスト |
| 2 | ラッピング `<label>` | 親 `<label>` 要素のテキスト（input要素自体を除外） |
| 3 | `aria-label` | aria-label属性値 |
| 4 | `aria-labelledby` | aria-labelledby参照先要素のテキスト |
| 5 | `placeholder` | placeholder属性値（フォールバック） |

いずれにも該当しない場合は空文字 `''` を返す。

### `getSelectOptions(el): readonly SelectOption[]`

- **インプット**: `el: HTMLSelectElement`
- **説明**: `<select>` 要素から空でないオプション一覧（`{ value, label }` 配列）を抽出する。

### `getSurroundingText(el): string`

- **インプット**: `el: HTMLElement`
- **説明**: フィールド周辺のテキストコンテキストを収集する。親要素（200文字以内）と前の兄弟要素のテキストを結合し、最大300文字で切り詰める。LLMの文脈理解に使用。
