"""
CartSage OCR Service - Smart Receipt Parsing
Extracts product items with names, quantities, and prices from receipt images.
Handles tabular formats like: ITEM_NAME QTY RATE AMOUNT
"""
import re
import os
import platform
from typing import List, Tuple, Optional

import pytesseract
from PIL import Image

from ..schemas import OCRLine
from ..utils.image_preprocess import preprocess_image

# Configure Tesseract path for Windows
if platform.system() == "Windows":
    tesseract_path = os.environ.get(
        "TESSERACT_CMD", 
        r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    )
    if os.path.exists(tesseract_path):
        pytesseract.pytesseract.tesseract_cmd = tesseract_path


# Lines to skip (headers, footers, totals, store info)
SKIP_PATTERNS = [
    r'sub\s*total',
    r'food\s*total',
    r'food\)',  # OCR misread "(Food Total"
    r'total\s*:',
    r'^total$',
    r'gst',
    r'cgst',
    r'sgst',
    r's\.g\.s\.t',
    r'c\.g\.s\.t',
    r'\$\.g\.s\.t',  # OCR misreads S as $
    r'@\s*\d+%',  # Tax percentages like @9%
    r'\d+%',  # Any percentage
    r'^tax\b',
    r'^vat\b',
    r'^discount\b',
    r'^change\b',
    r'^balance\b',
    r'^cash\b',
    r'^card\b',
    r'^upi\b',
    r'^payment\b',
    r'^amount$',
    r'grand\s*total',
    r'net\s*(amount|total)',
    r'round\s*off',
    r'thank\s*you',
    r'thannk\s*you',
    r'welcome',
    r'visit\s*again',
    r'^date\s*:',
    r'^time\s*:',
    r'bill\s*no',
    r'^invoice',
    r'w\.?\s*no',
    r't\.?\s*no',
    r'^receipt',
    r'^customer',
    r'^phone',
    r'^mobile',
    r'^address',
    r'^gstin',
    r'^gst-',
    r'^fssai',
    r'particulars',
    r'qty\s*rate',
    r'^e\.?\&?o\.?e',
    r'veg\s*restaurant',
    r'highway',
    r'bus\s*stop',
    r'garden',
    r'^\*+$',
    r'^-+$',
    r'^=+$',
    r'^\d{1,2}[/\-]\d{1,2}[/\-]?\d{0,4}$',  # Date patterns
    r'^\d{1,2}:\d{2}',  # Time patterns
    r'^\(\d{2}:\d{2}',  # Time in brackets
]


def _should_skip_line(line: str) -> bool:
    """Check if line should be skipped (headers, totals, etc.)"""
    line_lower = line.lower().strip()
    
    # Skip empty or very short lines
    if len(line_lower) < 3:
        return True
    
    # Skip lines matching skip patterns
    for pattern in SKIP_PATTERNS:
        if re.search(pattern, line_lower, re.IGNORECASE):
            return True
    
    # Skip lines that are all numbers (likely just a price or code)
    if re.match(r'^[\d\s.,/\-₹]+$', line):
        return True
    
    # Skip lines that are just symbols
    if re.match(r'^[\W\s]+$', line):
        return True
    
    return False


def _parse_tabular_line(line: str) -> Optional[Tuple[str, float, float]]:
    """
    Parse a tabular receipt line format: ITEM_NAME QTY RATE AMOUNT
    Returns (name, quantity, price) or None if not matching
    """
    # Split line into tokens
    tokens = line.split()
    if len(tokens) < 3:
        return None
    
    # Find numeric tokens from the end
    numbers = []
    name_end_idx = len(tokens)
    
    for i in range(len(tokens) - 1, -1, -1):
        token = tokens[i].replace(',', '.').replace('/-', '')
        # Remove currency symbols
        token = re.sub(r'[₹$]', '', token)
        try:
            num = float(token)
            numbers.insert(0, (i, num))
            name_end_idx = i
        except ValueError:
            # Stop when we hit a non-number (that's part of name)
            if len(numbers) >= 1:
                break
    
    if len(numbers) < 2:
        return None
    
    # Get the item name (everything before the numbers)
    name = ' '.join(tokens[:name_end_idx]).strip()
    if not name or len(name) < 2:
        return None
    
    # Parse based on number of numeric columns found
    if len(numbers) >= 3:
        # Format: ITEM QTY RATE AMOUNT - use last as price, third-to-last as qty
        quantity = numbers[-3][1]
        price = numbers[-1][1]
    elif len(numbers) == 2:
        # Format: ITEM QTY/RATE AMOUNT or ITEM PRICE
        # If first number is small (likely qty), use it as quantity
        if numbers[0][1] <= 10 and numbers[0][1] == int(numbers[0][1]):
            quantity = numbers[0][1]
            price = numbers[1][1]
        else:
            quantity = 1
            price = numbers[-1][1]
    else:
        quantity = 1
        price = numbers[-1][1]
    
    # Validate
    if quantity <= 0 or quantity > 100:
        quantity = 1
    if price <= 0 or price > 100000:
        return None
    
    return name, quantity, price


def _clean_item_name(name: str) -> str:
    """Clean up the item name"""
    # Remove leading/trailing special chars
    name = re.sub(r'^[\s*\-=:]+|[\s*\-=:]+$', '', name)
    
    # Remove multiple spaces
    name = re.sub(r'\s+', ' ', name)
    
    # Remove trailing numbers that might be codes
    name = re.sub(r'\s+\d{4,}$', '', name)
    
    # Title case if all caps
    if name.isupper() and len(name) > 3:
        name = name.title()
    
    return name.strip()


def _parse_receipt_lines(text: str) -> List[OCRLine]:
    """
    Smart receipt line parsing:
    - Filters out non-item lines (headers, totals, store info)
    - Parses tabular format: ITEM QTY RATE AMOUNT
    - Cleans up item names
    """
    items: List[OCRLine] = []
    
    for raw_line in text.splitlines():
        raw = raw_line.strip()
        
        # Skip lines that aren't product items
        if _should_skip_line(raw):
            continue
        
        # Try to parse as tabular format
        result = _parse_tabular_line(raw)
        
        if result:
            name, quantity, price = result
            name = _clean_item_name(name)
            
            if len(name) >= 2:
                items.append(OCRLine(
                    raw=raw,
                    name=name,
                    quantity=quantity,
                    price=price
                ))
    
    return items


def extract_text_lines(image: Image.Image) -> Tuple[str, List[OCRLine]]:
    """
    Full OCR pipeline:
    - Convert to grayscale (minimal preprocessing for PSM 11)
    - Extract text using Tesseract PSM 11 (sparse text)
    - Smart parsing to identify product items
    """
    # Just convert to grayscale - PSM 11 works better with minimal preprocessing
    from PIL import ImageOps
    gray = ImageOps.grayscale(image)
    
    # Use PSM 11 (sparse text) to capture tabular data columns
    config = "--oem 3 --psm 11 -l eng"
    text = pytesseract.image_to_string(gray, config=config)
    
    # Parse into structured items - handle sparse format
    items = _parse_sparse_receipt(text)
    
    return text, items


def _parse_sparse_receipt(text: str) -> List[OCRLine]:
    """
    Parse sparse OCR output where items and prices may be on separate lines.
    Looks for pattern: item name followed by numbers on next lines.
    """
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    items: List[OCRLine] = []
    
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Skip headers/footers
        if _should_skip_line(line):
            i += 1
            continue
        
        # Skip lines that are just numbers
        if re.match(r'^[\d\s.,]+$', line):
            i += 1
            continue
        
        # This might be an item name - look for numbers in following lines
        item_name = _clean_item_name(line)
        if len(item_name) < 2:
            i += 1
            continue
        
        # Collect subsequent numbers (qty, rate, amount)
        numbers = []
        j = i + 1
        while j < len(lines) and len(numbers) < 4:
            next_line = lines[j].strip()
            # Try to parse as number
            try:
                num_str = next_line.replace(',', '.').replace('/-', '')
                num = float(num_str)
                if 0 < num < 100000:
                    numbers.append(num)
                    j += 1
                else:
                    break
            except ValueError:
                break
        
        # If we found numbers, create an item
        if numbers:
            if len(numbers) >= 3:
                # QTY, RATE, AMOUNT - use qty and amount
                quantity = numbers[0]
                price = numbers[-1]
            elif len(numbers) == 2:
                # Could be RATE, AMOUNT or QTY, PRICE
                if numbers[0] <= 10 and numbers[0] == int(numbers[0]):
                    quantity = numbers[0]
                    price = numbers[1]
                else:
                    quantity = 1
                    price = numbers[-1]
            else:
                quantity = 1
                price = numbers[0]
            
            items.append(OCRLine(
                raw=f"{line} {' '.join(str(n) for n in numbers)}",
                name=item_name,
                quantity=quantity,
                price=price
            ))
            i = j  # Skip past the numbers
        else:
            i += 1
    
    return items
