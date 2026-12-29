/**
 * Generates an on-demand crisp sample official Sri Lankan government letter image
 * (only when the user explicitly clicks "Try Sample Letter") so they can test
 * the real OCR -> Translation -> Extraction -> Review workflow immediately.
 */
export function generateSampleOfficialLetterDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1100;
  canvas.height = 1520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm official bond paper background
  ctx.fillStyle = '#FCFAF4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper border
  ctx.strokeStyle = '#E5DFD0';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

  // Letterhead bar
  ctx.fillStyle = '#18201D';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('MINISTRY OF PLANTATION & COMMUNITY INFRASTRUCTURE', 550, 120);
  ctx.font = '600 22px sans-serif';
  ctx.fillStyle = '#33413B';
  ctx.fillText('பெருந்தோட்ட மற்றும் சமூக உட்கட்டமைப்பு அமைச்சு', 550, 158);
  ctx.font = '400 18px sans-serif';
  ctx.fillText('No. 349, Galle Road, Colombo 03, Sri Lanka', 550, 192);

  // Divider rule
  ctx.strokeStyle = '#18201D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(90, 218);
  ctx.lineTo(1010, 218);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(90, 224);
  ctx.lineTo(1010, 224);
  ctx.stroke();

  // Official PDB RECEIVED Rubber Stamp (top right — clearly distinct date from letter date!)
  ctx.save();
  ctx.translate(815, 310);
  ctx.rotate(-0.08);
  ctx.strokeStyle = '#24478F';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(-155, -62, 310, 124);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-147, -54, 294, 108);
  ctx.fillStyle = '#24478F';
  ctx.textAlign = 'center';
  ctx.font = '700 18px monospace';
  ctx.fillText('PALMYRAH DEVELOPMENT BOARD', 0, -24);
  ctx.font = '700 24px monospace';
  ctx.fillText('RECEIVED', 0, 8);
  ctx.font = '700 22px monospace';
  ctx.fillText('28/12/2026', 0, 40);
  ctx.restore();

  // Ref No & Letter Date (left)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#18201D';
  ctx.font = '500 20px monospace';
  ctx.fillText('My Ref: MPCI/PD/2026/1148', 96, 300);
  ctx.fillText('Date  : 19/12/2026', 96, 336);

  // To block
  ctx.font = '600 20px sans-serif';
  ctx.fillText('To:', 96, 430);
  ctx.font = '400 21px sans-serif';
  ctx.fillText('The Chairman,', 96, 464);
  ctx.fillText('Palmyrah Development Board,', 96, 496);
  ctx.fillText('No. 244, Galle Road, Jaffna.', 96, 528);

  // Subject (Tamil + brief clarity)
  ctx.font = '700 22px sans-serif';
  ctx.fillText('பொருள்: 2027 ஆம் ஆண்டுக்கான பனை உற்பத்தி அபிவிருத்தி', 96, 615);
  ctx.fillText('கருத்திட்டத்திற்கு நிதி ஒதுக்கீடு கோருதல் தொடர்பாக.', 96, 650);
  ctx.beginPath();
  ctx.moveTo(96, 662);
  ctx.lineTo(940, 662);
  ctx.strokeStyle = '#18201D';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Body paragraphs (Tamil official correspondence)
  ctx.font = '400 21px sans-serif';
  const lines = [
    'மதிப்பிற்குரிய தலைவர் அவர்களுக்கு,',
    '',
    '2027 ஆம் ஆண்டுக்கான வடக்கு மற்றும் கிழக்கு மாகாணங்களில் உள்ள',
    'பனை கைப்பணி மற்றும் பதநீர் உற்பத்திச் சங்கங்களை வலுப்படுத்துவதற்கான',
    'செயற்திட்ட முன்மொழிவினை 2027 ஜனவரி 15 ஆம் திகதிக்கு முன்னதாக',
    'இவ்வமைச்சுக்கு சமர்ப்பிக்குமாறு அன்புடன் கேட்டுக்கொள்கிறேன்.',
    '',
    'மேற்படி திட்டத்திற்காக உத்தேசமாக ரூ. 12,500,000.00 (பன்னிரண்டு',
    'மில்லியன் ஐந்நூறு ஆயிரம் ரூபா) நிதி ஒதுக்கீடு செய்ய எதிர்பார்க்கப்படுகிறது.',
    'இத்துடன் தொடர்புடைய மதிப்பீட்டு விபரங்களையும் இணைத்து அனுப்பவும்.',
    '',
    'உங்கள் விரைவான பதிலுக்கு நன்றி.',
    '',
    'தங்கள் உண்மையுள்ள,',
  ];
  let y = 730;
  for (const line of lines) {
    ctx.fillText(line, 96, y);
    y += 38;
  }

  // Handwritten-style signature stroke
  ctx.save();
  ctx.strokeStyle = '#1C3570';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(110, 1300);
  ctx.bezierCurveTo(135, 1255, 165, 1315, 200, 1280);
  ctx.bezierCurveTo(225, 1260, 240, 1295, 285, 1272);
  ctx.bezierCurveTo(310, 1262, 330, 1286, 375, 1274);
  ctx.stroke();
  ctx.restore();

  // Signatory details
  ctx.fillStyle = '#18201D';
  ctx.font = '600 21px sans-serif';
  ctx.fillText('R. Subramaniam', 96, 1350);
  ctx.font = '400 20px sans-serif';
  ctx.fillText('Additional Secretary (Development)', 96, 1384);
  ctx.fillText('Ministry of Plantation & Community Infrastructure', 96, 1416);

  return canvas.toDataURL('image/png');
}
