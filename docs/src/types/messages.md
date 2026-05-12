# messages.ts - メッセージプロトコル型定義

**ファイル**: `src/types/messages.ts`

Content Script / Popup と Service Worker 間の通信に使用するメッセージ型を定義する。判別共用体（Discriminated Union）パターンにより、`type` フィールドで型安全なメッセージルーティングを実現。

## 依存関係

- `./mapping.ts` - `FormField`, `PageContext`, `FieldMapping` 型

## リクエストメッセージ型

### `Message`（共用体型）

以下のすべてのメッセージ型の判別共用体:

```typescript
type Message =
  | AnalyzeFormMessage
  | FillFormMessage
  | GetProfilesMessage
  | UnlockMessage
  | LockMessage
  | GetAuthStateMessage
  | SaveCorrectionMessage
  | TriggerAutofillMessage
  | FormsDetectedMessage
  | SetupMasterPasswordMessage
```

### 各メッセージ型

#### `AnalyzeFormMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'ANALYZE_FORM'` | 判別フィールド |
| `fields` | `readonly FormField[]` | 解析対象フィールド |
| `pageContext` | `PageContext` | ページコンテキスト |
| `profileId?` | `string` | 使用するプロフィールID（省略時はドメインバインド/デフォルト） |

#### `FillFormMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'FILL_FORM'` | 判別フィールド |
| `mappings` | `readonly FieldMapping[]` | 適用するマッピング |
| `profileId` | `string` | 使用プロフィールID |

#### `GetProfilesMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'GET_PROFILES'` | 判別フィールド |

#### `UnlockMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'UNLOCK'` | 判別フィールド |
| `password` | `string` | マスターパスワード |

#### `LockMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'LOCK'` | 判別フィールド |

#### `GetAuthStateMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'GET_AUTH_STATE'` | 判別フィールド |

#### `SaveCorrectionMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'SAVE_CORRECTION'` | 判別フィールド |
| `domain` | `string` | 対象ドメイン |
| `formHash` | `string` | フォーム構造ハッシュ |
| `fieldId` | `string` | 補正対象フィールドID |
| `originalProfileKey` | `string` | 元のプロフィールキー |
| `correctedProfileKey` | `string` | 修正後のプロフィールキー |
| `correctedValue` | `string` | 修正後の値 |

#### `TriggerAutofillMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'TRIGGER_AUTOFILL'` | 判別フィールド |
| `profileId?` | `string` | 使用するプロフィールID |

#### `FormsDetectedMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'FORMS_DETECTED'` | 判別フィールド |
| `formCount` | `number` | 検出されたフォーム数 |
| `fieldCount` | `number` | 検出されたフィールド総数 |

#### `SetupMasterPasswordMessage`

| フィールド | 型 | 説明 |
|---|---|---|
| `type` | `'SETUP_MASTER_PASSWORD'` | 判別フィールド |
| `password` | `string` | 設定するマスターパスワード |

## レスポンス型

### `MessageResponse<T>`

| フィールド | 型 | 説明 |
|---|---|---|
| `success` | `boolean` | 処理成功フラグ |
| `data?` | `T` | レスポンスデータ（成功時） |
| `error?` | `string` | エラーメッセージ（失敗時） |

## データ型

### `AuthState`

`'needs_setup' | 'locked' | 'unlocked'` - 認証状態の列挙

### `AuthStateData`

| フィールド | 型 | 説明 |
|---|---|---|
| `state` | `AuthState` | 現在の認証状態 |

### `ProfileListItem`

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | `string` | プロフィールID |
| `name` | `string` | プロフィール名 |
| `isDefault` | `boolean` | デフォルトプロフィールか |

### `AnalyzeFormResponse`

| フィールド | 型 | 説明 |
|---|---|---|
| `mappings` | `readonly FieldMapping[]` | 値解決済みマッピング配列 |
| `formHash` | `string` | フォーム構造ハッシュ |
| `cached` | `boolean` | キャッシュヒットしたか |
