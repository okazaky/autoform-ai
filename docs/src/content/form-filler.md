# form-filler.ts - フォーム自動入力モジュール

**ファイル**: `src/content/form-filler.ts`

マッピング結果に基づいてDOM要素に値を設定する。React/Vue/Angular等のSPAフレームワークとの互換性を確保するため、ネイティブsetterとイベントディスパッチを使用する。

## 依存関係

- `../types/mapping.ts` - `FieldMapping` 型

## 関数一覧

### `fillField(element, value): FillResult`

- **インプット**:
  - `element: HTMLElement` - 値を設定するフォームフィールド要素
  - `value: string` - 設定する値
- **アウトプット**: `FillResult` - 入力結果（成功/失敗とエラー詳細）
- **説明**: 単一のフォームフィールドに値を設定する。要素タイプに応じた入力方法を使い分ける。

| 要素タイプ | 処理 |
|---|---|
| `HTMLInputElement (text系)` | ネイティブsetter + イベントディスパッチ |
| `HTMLInputElement (radio)` | 同名グループ内で値/ラベル一致を検索してチェック |
| `HTMLInputElement (checkbox)` | `true/1/yes/on/checked` でチェック状態を設定 |
| `HTMLSelectElement` | 値一致 → テキスト部分一致（大小文字無視）で選択 |
| `HTMLTextAreaElement` | テキスト入力と同様のネイティブsetter方式 |

値が空文字の場合は何もせず `success: true` を返す。

### `fillForm(mappings, root?): readonly FillResult[]`

- **インプット**:
  - `mappings: readonly FieldMapping[]` - フィールドマッピング配列（`fieldId` と `value` を使用）
  - `root: Document | HTMLElement` - DOM検索のルート要素（デフォルト: `document`）
- **アウトプット**: `readonly FillResult[]` - 各フィールドの入力結果配列
- **説明**: マッピング配列の各要素に対して `fillField()` を実行する。`fieldId` で要素を検索（`#id` → `[data-af-id]` の順）。`CSS.escape` が利用可能な環境ではIDをエスケープする。要素が見つからない場合は `error: 'Element not found'` を返す。

## 内部関数（非公開）

### `getNativeSetter(el): ((value: string) => void) | null`

- **説明**: `HTMLInputElement.prototype`, `HTMLTextAreaElement.prototype`, `HTMLSelectElement.prototype` の `value` プロパティのネイティブ setter を取得する。React等のフレームワークが `value` を書き換えている場合でも、ネイティブのsetterを使うことで変更検知を確実にトリガーする。

### `dispatchInputEvents(el): void`

- **説明**: フレームワークの変更検知をトリガーするために以下の順序でイベントをディスパッチする:
  1. `focus`（bubbles: true）
  2. `input`（bubbles: true）
  3. `change`（bubbles: true）
  4. `blur`（bubbles: true）

### `fillTextInput(el, value): void`

- **説明**: テキスト系 input / textarea に値を設定。ネイティブsetterがあればそちらを使用し、なければ直接 `el.value` に設定した後、イベントをディスパッチ。

### `fillSelect(el, value): boolean`

- **説明**: select要素の値を設定。まずオプションの `value` で完全一致を検索し、見つからなければオプションの表示テキストで大小文字無視の部分一致を試行。マッチしたら `selectedIndex` を設定してイベントをディスパッチ。

### `fillRadio(el, value): boolean`

- **説明**: ラジオボタングループ内で値またはラベルが一致するものを検索してチェック。フォーム内またはドキュメント全体から同名のラジオボタンを取得して照合。

### `fillCheckbox(el, value): void`

- **説明**: チェックボックスの状態を設定。`true`, `1`, `yes`, `on`, `checked` のいずれかならチェックON、それ以外はOFF。現在の状態と異なる場合のみ変更。

### `findRadioLabel(radio): string`

- **説明**: ラジオボタンのラベルテキストを取得。`<label for="id">` → 親 `<label>` の順で検索。

## 型定義

### `FillResult`

| フィールド | 型 | 説明 |
|---|---|---|
| `fieldId` | `string` | フィールドID |
| `success` | `boolean` | 入力成功か |
| `error?` | `string` | エラー詳細（失敗時のみ） |
