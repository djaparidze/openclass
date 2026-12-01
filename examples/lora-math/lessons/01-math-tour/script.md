# A tour of the math

## formula
LoRA in three lines: the new weights are the old ones plus a change, and the change is a tall matrix times a wide one.

## spectrum
A random update spreads its weight over many directions. A useful fine-tune puts almost all of it in a few.

## grid
A rank-one update moves every point of the plane along one line, the direction b.

## landscape
Full fine-tuning can walk downhill in any direction. LoRA may only move along the allowed one, and stops close to the bottom.

## outer
A rank-one matrix is one column times one row: sixty-four cells from sixteen trained numbers.
