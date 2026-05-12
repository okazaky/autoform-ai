# message-handler.ts - メッセージハンドラー

**ファイル**: `src/background/message-handler.ts`

Content Script / Popup から Service Worker へのメッセージをルーティングし、適切なサービスに振り分ける。Chrome Extension のメッセージングプロトコルのハブ。

## 依存関係

- `../types/messages.ts` - `Message`, `MessageResponse`, `AuthStateData`, `ProfileListItem`, `AnalyzeFormResponse` 型
- `./profile.ts` - `ProfileManager` 型
- `./master-password.ts` - `MasterPasswordManager` 型
- `./mapping-service.ts` - `MappingService` 型
- `./cache-manager.ts` - `CacheManager` 型

## 関数一覧

### `createMessageHandler(deps): { handleMessage }`

- **インプット**: `deps: MessageHandlerDeps` - 各サービスの依存関係
- **アウトプット**: `{ handleMessage }` - メッセージハンドラー関数を持つオブジェクト
- **説明**: メッセージハンドラーを生成するファクトリ関数。

### `handleMessage(message, sendResponse): Promise<void>`

返されたオブジェクトのメソッド。

- **インプット**:
  - `message: Message` - 受信メッセージ（判別共用体型）
  - `sendResponse: ResponseSender` - レスポンス送信コールバック
- **アウトプット**: `Promise<void>`
- **説明**: メッセージの `type` フィールドで分岐し、対応するサービスを呼び出す。全エラーはキャッチされ `{ success: false, error }` 形式で返される。

## メッセージタイプ一覧

| type | 説明 | ロック時 | 主な処理 |
|---|---|---|---|
| `GET_AUTH_STATE` | 認証状態取得 | 許可 | `needs_setup` / `locked` / `unlocked` を返す |
| `SETUP_MASTER_PASSWORD` | マスターパスワード初期設定 | 許可 | パスワードセットアップ後 `unlocked` を返す |
| `UNLOCK` | ロック解除 | 許可 | パスワード検証、成功時 `unlocked` / 失敗時エラー |
| `LOCK` | ロック | 許可 | 即座にロック状態に遷移 |
| `GET_PROFILES` | プロフィール一覧取得 | 拒否 | `ProfileListItem[]` を返す |
| `ANALYZE_FORM` | フォーム解析・マッピング | 拒否 | マッピングパイプライン実行（後述） |
| `SAVE_CORRECTION` | ユーザー補正保存 | 拒否 | 補正保存 + キャッシュ無効化 |
| `TRIGGER_AUTOFILL` | 自動入力トリガー | -- | Content Script への転送用（成功応答のみ） |
| `FORMS_DETECTED` | フォーム検出通知 | -- | Content Script からの通知受信（成功応答のみ） |

## ANALYZE_FORM 処理詳細

`ANALYZE_FORM` メッセージ受信時の処理フロー:

1. ロック状態チェック（ロック中ならエラー返却）
2. 自動ロックタイマーをリセット
3. プロフィール取得:
   - `profileId` 指定あり: 指定IDでプロフィール取得
   - `profileId` なし: ドメインバインドまたはデフォルトプロフィールを使用
4. フォーム構造からSHA-256ハッシュを計算（`name`, `type`, `label`, `autocomplete` を使用）
5. `mappingService.analyzeAndMap()` を実行
6. `AnalyzeFormResponse`（mappings, formHash, cached）を返却

## SAVE_CORRECTION 処理詳細

1. ロック状態チェック
2. `UserCorrection` オブジェクトを生成（`crypto.randomUUID()` でID付与）
3. `cacheManager.addCorrection()` で補正保存
4. `cacheManager.invalidateCache()` で該当フォームのキャッシュを無効化（次回は補正を反映した再マッピング）

## 型定義

### `MessageHandlerDeps`

| フィールド | 型 | 説明 |
|---|---|---|
| `profileManager` | `ProfileManager` | プロフィール管理サービス |
| `masterPassword` | `MasterPasswordManager` | マスターパスワード管理 |
| `mappingService` | `MappingService` | マッピングオーケストレーター |
| `cacheManager` | `CacheManager` | キャッシュ管理 |

### `ResponseSender`

`(response: MessageResponse<unknown>) => void` - レスポンス送信用コールバック型

## 内部関数（非公開）

### `success<T>(data): MessageResponse<T>`

- **説明**: `{ success: true, data }` 形式のレスポンスを生成

### `error(message): MessageResponse<never>`

- **説明**: `{ success: false, error: message }` 形式のエラーレスポンスを生成
