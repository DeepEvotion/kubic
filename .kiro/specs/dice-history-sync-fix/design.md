# Design Document

## Overview

This design addresses the synchronization issue between the 3D dice visualization and the roll history. The root cause is a mismatch between how the server generates roll results and how the client maps those results to dice face rotations.

**Current Problem:**
- Server returns `result_index + 1` (e.g., face index 4 becomes result 5)
- Client's `setDieToShowFace()` expects face numbers 1-6
- Client's dice materials are ordered as `[1, 6, 2, 5, 3, 4]` for cube faces `[right, left, top, bottom, front, back]`
- The rotation logic in `setDieToShowFace()` doesn't correctly account for this material ordering

**Solution:**
Fix the client-side rotation logic to correctly display the face number that matches the server's result.

## Architecture

### Component Interaction Flow

```
Server (app.py)
  └─> Generates result_index (0-5)
  └─> Returns result_index + 1 (1-6)
       ↓
Client (app.js)
  └─> Receives results array [1-6]
  └─> Calls animateDiceRoll(results)
       └─> Calls setDieToShowFace(die, faceNumber)
            └─> Sets rotation to display correct face
  └─> Calls addToHistory(rollData)
       └─> Displays same numbers in history
```

### Face Mapping for d6

The Three.js BoxGeometry has 6 faces with materials applied in this order:
- Index 0 (Right face): Material showing "1"
- Index 1 (Left face): Material showing "6"  
- Index 2 (Top face): Material showing "2"
- Index 3 (Bottom face): Material showing "5"
- Index 4 (Front face): Material showing "3"
- Index 5 (Back face): Material showing "4"

To show a specific number on top, we need to rotate the cube appropriately.

## Components and Interfaces

### Modified Functions

#### 1. `setDieToShowFace(die, faceNumber)`

**Purpose:** Rotate the dice to show the specified face number on top

**Current Issue:** The rotation logic doesn't correctly map face numbers to rotations

**Fix:** Update rotation logic to account for the material array ordering

**Input:**
- `die`: THREE.Mesh object representing the dice
- `faceNumber`: Number to display on top (1-6)

**Logic:**
```
Face 1 is on RIGHT (index 0) → Rotate Z by -90° to bring right to top
Face 2 is on TOP (index 2) → No rotation needed (already on top)
Face 3 is on FRONT (index 4) → Rotate X by -90° to bring front to top
Face 4 is on BACK (index 5) → Rotate X by 90° to bring back to top
Face 5 is on BOTTOM (index 3) → Rotate X by 180° to bring bottom to top
Face 6 is on LEFT (index 1) → Rotate Z by 90° to bring left to top
```

#### 2. `animateDiceRoll(results)`

**Current State:** Already correctly passes `results[index]` to `setDieToShowFace()`

**Verification Needed:** Ensure results array is used as-is without modification

#### 3. `addToHistory(rollData)`

**Current State:** Already correctly uses `rollData.results` from server

**Verification Needed:** Ensure no transformation of results before display

## Data Models

### Roll Result Data Structure

```javascript
{
  success: true,
  results: [3, 5, 2],  // Array of face numbers (1-6 for d6)
  sum: 10,
  timestamp: "2024-12-02T10:30:00.000Z"
}
```

### History Item Structure

```javascript
{
  results: [3, 5, 2],
  sum: 10,
  timestamp: "10:30:00",
  diceType: "3d6"
}
```

## Error Handling

### Validation

1. **Face Number Range:** Ensure `faceNumber` is within valid range (1-6 for d6)
2. **Results Array Length:** Verify results array length matches dice count
3. **Dice Type Consistency:** Ensure face count matches dice type

### Edge Cases

1. **Non-d6 Dice:** For dice types other than d6 (d4, d8, d10, d12, d20, d100), the current simple material approach won't work. These already use a single material, so the rotation logic should be simplified or skipped.

2. **Multiple Dice:** Ensure each die in the array is rotated to show its corresponding result

## Testing Strategy

### Manual Testing

1. **Single Die Test:**
   - Roll a single d6
   - Verify the number on top matches the history entry
   - Repeat 10 times to test all faces

2. **Multiple Dice Test:**
   - Roll 3d6
   - Verify each die shows the correct number
   - Verify history shows all three numbers correctly

3. **Edge Cases:**
   - Test with d4, d8, d10, d12, d20, d100
   - Verify non-d6 dice don't break

### Verification Steps

1. Add console logging to track:
   - Server result: `console.log('Server result:', data.results)`
   - Face number passed to rotation: `console.log('Setting face:', faceNumber)`
   - Final rotation: `console.log('Rotation:', die.rotation)`

2. Visual verification:
   - After roll completes, manually count dots/read number on top face
   - Compare with history entry
   - They must match exactly

## Implementation Notes

### Key Changes

1. **Fix rotation logic in `setDieToShowFace()`:**
   - Update the switch statement to correctly map face numbers to rotations
   - Add comments explaining the material ordering

2. **Add validation:**
   - Check if die has array of materials (d6) vs single material (other dice)
   - Only apply rotation logic for d6

3. **Add debugging:**
   - Temporary console logs to verify correct mapping
   - Remove after testing confirms fix

### Code Comments

Add clear comments explaining:
- Material array ordering: `[1, 6, 2, 5, 3, 4]` maps to `[right, left, top, bottom, front, back]`
- Rotation logic: Which rotation brings which face to the top
- Why non-d6 dice are handled differently

## Performance Considerations

- No performance impact expected
- Rotation calculations are simple trigonometry
- No additional API calls or data processing required

## Security Considerations

- No security implications
- This is purely a client-side visualization fix
- Server-side roll generation remains unchanged and secure
