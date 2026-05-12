# profile-resolver.ts - プロフィール値リゾルバー

**ファイル**: `src/background/profile-resolver.ts`

ドット記法のプロフィールキー（例: `basic.lastName`）を実際のプロフィール値に解決する。マッピング結果に対してプロフィールデータを紐付ける役割を担う。

## 依存関係

- `../types/profile.ts` - `Profile` 型
- `../types/mapping.ts` - `FieldMapping` 型

## 関数一覧

### `resolveProfileValue(profile, profileKey): string | null`

- **インプット**:
  - `profile: Profile` - ユーザーのプロフィールデータ
  - `profileKey: string` - ドット記法のキー（例: `basic.lastName`, `financial.creditCard.name`）
- **アウトプット**: `string | null` - 解決された値。キーが見つからない場合、パーツが2未満の場合、または `enabled === false` の場合は `null`
- **説明**: プロフィールオブジェクトをドット記法のキーで再帰的にたどり、`Field<T>` オブジェクト（`{ value, enabled }` 構造）に到達したら `value` を文字列として返す。`enabled` が `false` のフィールドは `null` を返す。

#### 処理フロー

1. キーを `.` で分割し、パーツ数が2未満なら `null` を返す
2. プロフィールオブジェクトを各パーツで順次走査
3. 最終的に `{ value, enabled }` 構造のオブジェクトに到達したら:
   - `enabled === false` の場合 `null` を返す
   - それ以外は `String(value)` を返す
4. 途中で `null` / `undefined` に遭遇したら `null` を返す

### `resolveMappingValues(profile, mappings): readonly ResolvedMapping[]`

- **インプット**:
  - `profile: Profile` - ユーザーのプロフィールデータ
  - `mappings: readonly FieldMapping[]` - フィールドマッピング配列
- **アウトプット**: `readonly ResolvedMapping[]` - 値が解決されたマッピング配列
- **説明**: マッピング配列の各要素に対して `resolveProfileValue` を呼び出し、`value` フィールドを埋めた新しい配列を返す（イミュータブル）。値が解決できない場合は空文字 `''` を設定する。

## 型定義

### `ResolvedMapping`

`FieldMapping` を拡張し、`value: string` を必須フィールドとして持つ。

| フィールド | 型 | 説明 |
|---|---|---|
| `fieldId` | `string` | フォームフィールドID |
| `profileKey` | `string` | ドット記法のプロフィールキー |
| `value` | `string` | 解決されたプロフィール値 |
| `confidence` | `number` | マッチング信頼度 |
| `source` | `MatchSource` | マッチングソース |
| `reasoning?` | `string` | LLMによる推論理由 |
