# Bitwise+ v1.6

## By BurningHot687

This extension expands on TurboWarp's _Bitwise_ extension, allowing you to convert to more bases, perform bit shifts, bit rotations, and logic operations, and work with 32-bit floats, characters and strings, and endianness.

By default, numeric inputs expect decimal numbers and all operations are done with signed 32-bit integers unless stated otherwise. This extension is TurboWarp compatible.

---

## Base Conversion

```scratch
<is [1011] [decimal v]?::#15448f
```

Returns true if the string can be read as the base. For example, octal numbers only allow digits 0-7, so 79 will return false, while 77 will return true. Also returns false on invalid input.

```scratch
(convert [4d2] from [hexadecimal v] to [decimal v]::#15448f
```

Returns converted value from original input (read as the first base) into the second base. Returns nothing on invalid input.

```scratch
([octal v] [77]::#15448f
```

Returns converted value from original input read as the base into decimal.

## Bitshifts

All of these take an original value and shift it by an amount. They also all support amounts greater than 32 and less than 0 via modulo 32. This means a shift of 33 is treated as 1, and a shift of -1 is treated as 31.

```scratch
((-13) >> (3)::#15448f
```

Returns signed right shift of original value by the amount. Keeps original sign of the original value by copying it to empty spots.

```scratch
([13] \<\< (3)::#15448f
```

Returns left shift of original value by the amount.

```scratch
([-13] >>> (3)::#15448f
```

Returns unsigned right shift of the original value by the amount. Does not keep original sign of the original value, so it will flip the sign of negatives.

```scratch
(rotate [-13] right by (3)::#15448f
```

Returns circular right shift of the original value by the amount, which loops bits over rather than deleting them.

```scratch
(rotate [-13] left by (3)::#15448f
```

Returns circular left shift of the original value by the amount, which loops bits over rather than deleting them.

## Bitwise Logic

```scratch
(() & ()::#15448f
```

Returns bitwise AND of the two values.

```scratch
(() | ()::#15448f
```

Returns bitwise OR of the two values.

```scratch
(() ^ ()::#15448f
```

Returns bitwise XOR of the two values.

```scratch
(~()::#15448f
```

Returns bitwise NOT of the value.

```scratch
(~() & ()::#15448f
```

Returns bitwise NOT of bitwise AND, aka NAND.

```scratch
(~() | ()::#15448f
```

Returns bitwise NOT of bitwise OR, aka NOR.

```scratch
(~() ^ ()::#15448f
```

Returns bitwise NOT of bitwise XOR, aka XNOR.

---

## Extras

These blocks are more experimental and require caution. These are meant to be used for specific-use cases.

### Strings

Encoding options are _UTF-16_ and _Unicode_. Array-specific blocks do not appear until the PenguinMod _Arrays_ extension is loaded.

```scratch
(character (0) of [f] as [UTF-16 v] code::#15448f
```

Returns encoded value of selected character.

```scratch
(number (41) using [UTF-16 v] to character::#15448f
```

Returns character of number read as an encoding.

```scratch
(::ring)[foo?!] to [UTF-16 v] array(::ring)::ring control :: #15448f
```

Returns array of encoded values.

```scratch
([UTF-16 v] array ((::ring)(::ring):: ring control :: #0a094f) to string::#15448f
```

Returns string read from an array of encoded values.

### Constants

```scratch
(bitwise constant [largest int v]::#15448f
```

Returns selected constant. Constants include:

- _largest int_: `2147483647` (2^31 - 1), the maximum signed 32-bit integer.
- _largest uint_: `4294967295` (2^32 - 1), the maximum unsigned 32-bit integer.
- _smallest int_: `-2147483648` (-2^31), the minimum signed 32-bit integer.
- _largest positive f32_: `3.4028235e+38`, the largest finite positive 32-bit float.
- _smallest positive f32_: `1.4012985e-45`, the smallest positive subnormal 32-bit float.
- _largest safe positive f32_: `16777216` (2^24), the largest integer possible in a 32-bit float without losing precision.
- _NaN f32_: `NaN` (Not a Number).
- _positive infinity f32_: `Infinity`.

### Utilities

```scratch
(character (0) from right of [4d2]::#15448f
```

Returns the character from the index provided of the string. Indexing works backwards, starting at 0 on the last character and incrementing left. Accepts any string, not just numbers of any base.

### Floats and Bytes

Due to the way f32 stored, there may be precision errors unless using the exact right float values.

```scratch
(f32 (6.28) to [binary v]::#15448f
```

Returns converted value from original f32 into the base.

```scratch
([f00] in [hexadecimal v] to f32::#15448f
```

Returns converted value from the original value read as base into f32.

```scratch
(reverse endianness of (37)::#15448f
```

Returns reversed byte order of input.

### Configuration Settings (Deprecated)

These will be removed in a future update but are still available currently. These change how numbers are read to allow any amount of bits for integers. _static_ and _dynamic_ are the two modes, and _static_ is on by default.

```scratch
use a [dynamic v] length for binary::#15448f
```

Changes the representation of binary numbers. Two's complement is applied to the most significant bit provided rather than the 32nd bit in dynamic mode.

```scratch
<using [static v] length?::#15448f
```

Returns true if using the length option selected.
