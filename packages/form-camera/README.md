# @suron/form-camera

Live camera + form analysis (POC)

## Install

```bash
npm install @suron/form-camera
npx cap sync
```

## API

<docgen-index>

* [`echo(...)`](#echo)
* [`start(...)`](#start)
* [`stop()`](#stop)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

### echo(...)

```typescript
echo(options: { value: string; }) => any
```

| Param         | Type                            |
| ------------- | ------------------------------- |
| **`options`** | <code>{ value: string; }</code> |

**Returns:** <code>any</code>

--------------------


### start(...)

```typescript
start(options?: { camera?: "front" | "back" | undefined; } | undefined) => any
```

| Param         | Type                                         |
| ------------- | -------------------------------------------- |
| **`options`** | <code>{ camera?: 'front' \| 'back'; }</code> |

**Returns:** <code>any</code>

--------------------


### stop()

```typescript
stop() => any
```

**Returns:** <code>any</code>

--------------------

</docgen-api>
