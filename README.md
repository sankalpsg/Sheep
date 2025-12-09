# 🐑 Sheep Game Score Tracker

A web application for easily scoring member points in the Sheep Game, where players earn points equal to the number of people who gave the same answer.

## Features

- ✅ **Upload Google Sheets**: Import answers directly from CSV or Excel files
- ✅ **Easy Answer Entry**: Quickly add member names and their answers manually
- ✅ **Answer Grouping**: Automatically groups identical answers together
- ✅ **Combine Similar Answers**: Merge similar answers into one (e.g., "dog" and "dogs" can be combined)
- ✅ **Automatic Scoring**: Calculate scores instantly - points equal the number of matching answers
- ✅ **Score Display**: Beautiful, ranked display of final scores
- ✅ **Local Storage**: Your data is saved automatically in your browser
- ✅ **Responsive Design**: Works on desktop, tablet, and mobile devices
- ✅ **Drag & Drop**: Drag and drop files directly onto the upload area

## How to Use

1. **Open the Application**: Simply open `index.html` in your web browser

2. **Upload Google Sheet** (Recommended):
   - Export your Google Sheet as CSV or Excel (.xlsx, .xls)
   - Click "Choose File" or drag and drop the file onto the upload area
   - Expected format: Column 1 = Member Name, Column 2 = Answer
   - The app will automatically detect and skip header rows
   - All answers will be imported instantly

3. **Add Answers Manually** (Alternative):
   - Enter a member's name
   - Enter their answer
   - Click "Add Answer" or press Enter

3. **Combine Similar Answers** (Optional):
   - Click the "Combine" button next to any answer group
   - Select multiple answers you want to merge
   - Enter a new name for the combined answer
   - Click "Combine"

4. **Combine Similar Answers** (Optional):
   - Click the "Combine" button next to any answer group
   - Select multiple answers you want to merge
   - Enter a new name for the combined answer
   - Click "Combine"

5. **Calculate Scores**:
   - Once all answers are entered, click "Calculate Scores"
   - Scores are displayed ranked from highest to lowest
   - Points = Number of people who gave the same answer

6. **Reset**: Click "Reset All" to start a new game

## Google Sheet Format

When exporting from Google Sheets, make sure your sheet has:
- **Column A**: Member Names
- **Column B**: Answers
- Optional header row (will be automatically detected and skipped)

Example:
```
Member Name    | Answer
---------------|--------
Alice          | dog
Bob            | cat
Charlie        | dog
Diana          | bird
```

You can export as:
- **CSV** (File → Download → Comma-separated values)
- **Excel** (File → Download → Microsoft Excel)

## Scoring Rules

- Each member earns points equal to the number of people who gave the exact same answer
- For example:
  - If 5 people answered "dog", each gets 5 points
  - If 3 people answered "cat", each gets 3 points
  - If 1 person answered "bird", they get 1 point

## Example

**Answers:**
- Alice: "dog"
- Bob: "dog"
- Charlie: "cat"
- Diana: "dog"
- Eve: "cat"

**Scores:**
- Alice: 3 points (dog had 3 matches)
- Bob: 3 points (dog had 3 matches)
- Diana: 3 points (dog had 3 matches)
- Charlie: 2 points (cat had 2 matches)
- Eve: 2 points (cat had 2 matches)

## Browser Compatibility

Works in all modern browsers:
- Chrome
- Firefox
- Safari
- Edge

## No Installation Required

This is a standalone web application - no server, no installation, just open and use!

