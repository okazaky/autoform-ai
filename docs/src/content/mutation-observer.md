# mutation-observer.ts - フォーム動的検出オブザーバー

**ファイル**: `src/content/mutation-observer.ts`

MutationObserver をラップし、SPAのページ遷移や遅延ロードで動的に追加されるフォーム要素を検出する。デバウンス処理により頻繁なDOm変更時のコールバック過多を防ぐ。

## 依存関係

なし（DOM API のみ使用）

## 関数一覧

### `createFormObserver(callbacks, debounceMs?): FormObserver`

- **インプット**:
  - `callbacks: FormObserverCallbacks` - フォーム検出時のコールバック
  - `debounceMs: number` - デバウンス間隔（デフォルト: `500`ms）
- **アウトプット**: `FormObserver` - `start()` / `stop()` メソッドを持つオブザーバー
- **説明**: フォーム関連のDOM変更を監視するデバウンス付き MutationObserver を生成する。

#### FormObserver メソッド

| メソッド | 説明 |
|---|---|
| `start()` | 監視開始。`document.body` を対象に `MutationObserver` を開始する。二重起動を防止する。 |
| `stop()` | 監視停止。デバウンスタイマーをクリアし、`observer.disconnect()` を呼ぶ。 |

#### 監視対象

`MutationObserver` の設定:

| オプション | 値 | 説明 |
|---|---|---|
| `childList` | `true` | 子要素の追加/削除を監視 |
| `subtree` | `true` | 全子孫要素を対象 |
| `attributes` | `true` | 属性変更を監視 |
| `attributeFilter` | `['type', 'name', 'id', 'disabled', 'hidden']` | 監視対象属性を限定 |

#### トリガー条件

以下の条件でデバウンス付きコールバックが発火する:

1. **子要素追加時**: 追加された要素が `input`, `select`, `textarea`, `form` のいずれか、またはそれらを子孫に含む場合
2. **属性変更時**: `input`, `select`, `textarea`, `form` 要素の監視対象属性が変更された場合

#### デバウンス動作

- 変更検出ごとにタイマーをリセットし、`debounceMs` ミリ秒後にコールバックを1回だけ実行
- 連続したDOM変更（SPA遷移時のDOM再構築など）を1回のコールバックに集約

## 内部関数（非公開）

### `hasFormRelatedNodes(nodes): boolean`

- **説明**: NodeList 内にフォーム関連要素が存在するか判定。直接的なフォーム要素、またはフォーム要素を子孫に持つ要素をチェック。

### `isFormRelated(el): boolean`

- **説明**: 要素がフォーム関連（`input`, `select`, `textarea`, `form`）かを判定。

### `handleMutations(mutations): void`

- **説明**: MutationObserver のコールバック。`childList` の追加ノードと `attributes` の変更を確認し、フォーム関連変更があればデバウンス付きで `onFormsDetected` を呼ぶ。最初にマッチした mutation で即 return するため、1回のコールバックで複数回トリガーすることはない。

## 型定義

### `FormObserverCallbacks`

| フィールド | 型 | 説明 |
|---|---|---|
| `onFormsDetected` | `() => void` | フォーム関連DOM変更検出時のコールバック |

### `FormObserver`

| メソッド | 型 | 説明 |
|---|---|---|
| `start` | `() => void` | 監視開始 |
| `stop` | `() => void` | 監視停止 |
