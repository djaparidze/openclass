# LoRA, visually

**The one idea:** a fine-tune can be a small, low-rank change ΔW = B·A added to frozen weights W₀.

**Assumes you know:** what a matrix is, and that training nudges weights downhill on a loss.

**Length:** ~1 min, 1 lesson (an example course that ships with OpenClass)

## Lessons

### 01 · A tour of the math
1. What does LoRA add to a layer? (the formula, with d×r and r×k blocks)
2. Why is low rank enough? (singular values of a random vs. a low-rank update)
3. What does a rank-1 update do to space? (a grid moved along one direction)
4. What does restricting the update cost? (two descents on one loss landscape)
5. How many numbers does it save? (B·A as a heatmap, 16.8 M → 65.5 k)
