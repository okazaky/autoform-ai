# claude-api.ts - Claude API クライアント

**ファイル**: `src/background/claude-api.ts`

Claude API を使用したインテリジェントなフィールドマッピングクライアント。ルールエンジンでマッチしなかったフィールドに対して、LLMによる意味的なマッピングを実行する。プライバシー保護のため、プロフィールのキー名のみを送信し、値は一切送信しない。

## 依存関係

- `../types/mapping.ts` - `FormField`, `PageContext`, `FieldMapping` 型
- `../types/cache.ts` - `UserCorrection` 型

## 定数

| 定数 | 値 | 説明 |
|---|---|---|
| `TIMEOUT_MS` | `10_000` | APIリクエストタイムアウト（10秒） |
| `MAX_RETRIES` | `1` | 最大リトライ回数（合計2回試行） |
| `API_URL` | `https://api.anthropic.com/v1/messages` | Claude API エンドポイント |

## 関数一覧

### `createClaudeApiClient(config): ClaudeApiClient`

- **インプット**: `config: ClaudeApiConfig` - APIキーとモデル設定
- **アウトプット**: `ClaudeApiClient` - `mapFields` メソッドを持つクライアントオブジェクト
- **説明**: Claude API クライアントを生成するファクトリ関数。返されるオブジェクトの `mapFields` メソッドでフィールドマッピングを実行する。

### `mapFields(request): Promise<readonly FieldMapping[]>`

`ClaudeApiClient` のメソッド。

- **インプット**: `request: MapFieldsRequest` - マッピング対象のフィールド情報、ページコンテキスト、プロフィールキー一覧、過去のユーザー補正
- **アウトプット**: `Promise<readonly FieldMapping[]>` - 信頼度0.5以上のマッピング結果配列
- **説明**: Claude API にフォームフィールド情報を送信し、各フィールドに対する最適なプロフィールキーの割り当てを取得する。

#### 処理フロー

1. フィールド数に基づいてモデルを自動選択（5件以下: Haiku、6件以上: Sonnet）
2. フォームフィールドメタデータとページコンテキストからプロンプトを構築
3. ユーザーの過去の補正情報があればプロンプトに含める
4. タイムアウト付きで API を呼び出し（最大1回リトライ）
5. レスポンスからJSON配列を抽出・パース
6. 信頼度0.5未満のマッピングをフィルタリング
7. `source: 'llm'` として結果を返す（`value` は空文字、ローカルで解決される）

## 内部関数（非公開）

### `selectModel(unmatchedCount, configModel?): string`

- **説明**: フィールド数に基づくモデル自動選択。設定でモデルが指定されていればそちらを優先。
  - 5件以下: `claude-haiku-4-5-20251001`（高速・低コスト）
  - 6件以上: `claude-sonnet-4-5-20241022`（高精度）

### `buildPrompt(request): string`

- **説明**: マッピング用プロンプトを構築。ページURL・タイトル・見出し、プロフィールキー一覧、フォームフィールドのメタデータ（id, name, type, label, placeholder, autocomplete）、過去の補正情報を含む。日本語フォームラベルへの対応を指示。

### `fetchWithTimeout(url, options, timeoutMs): Promise<Response>`

- **説明**: `AbortController` を使用したタイムアウト付き `fetch` ラッパー。

## 型定義

### `ClaudeApiConfig`

| フィールド | 型 | 説明 |
|---|---|---|
| `apiKey` | `string` | Anthropic API キー |
| `model?` | `string` | 使用するモデル（省略時は自動選択） |

### `MapFieldsRequest`

| フィールド | 型 | 説明 |
|---|---|---|
| `fields` | `readonly FormField[]` | マッピング対象フィールド |
| `pageContext` | `PageContext` | ページのURL・タイトル・見出し |
| `profileKeys` | `readonly string[]` | 利用可能なプロフィールキー一覧 |
| `corrections?` | `readonly UserCorrection[]` | 過去のユーザー補正 |

### `MapFieldsResponseItem`

| フィールド | 型 | 説明 |
|---|---|---|
| `fieldId` | `string` | フィールドID |
| `profileKey` | `string` | マッピング先プロフィールキー |
| `confidence` | `number` | 信頼度（0.0 - 1.0） |
| `reasoning` | `string` | マッピング理由 |

### `ClaudeApiClient`

| メソッド | 型 | 説明 |
|---|---|---|
| `mapFields` | `(request: MapFieldsRequest) => Promise<readonly FieldMapping[]>` | フィールドマッピング実行 |
