BASE='https://raw.githubusercontent.com/edwardwaldman/unspool/qa/email-showcase/brand/email/showcase/'
P='#0f1d18';S='#152820';L='#24402f';I='#e9f0e4';M='#8ea595';T='#d3f05a';G='#7fd3a6';C='#ff8b6c'
UI="font-family:'Instrument Sans',-apple-system,'Helvetica Neue',Arial,sans-serif;"
HD="font-family:Unbounded,'Arial Black',Arial,sans-serif;"
feat=[(G,'Reels you swipe','A long read, cut into short reels with captions.'),
      (C,'Checks that explain','After each reel, one quick question, with why the answer is right.'),
      ('#f2d36b','A streak to keep','Come back each day; a weekly freeze covers a missed one.')]
frows=''.join(f'''<tr><td style="padding:0 0 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="top" width="14" style="width:14px;"><div style="width:14px;height:14px;background:{c};font-size:0;line-height:0;">&nbsp;</div></td>
<td style="padding-left:12px;{UI}"><div style="font-size:17px;font-weight:600;color:{I};line-height:1.3;">{h}</div>
<div style="font-size:15px;color:{M};line-height:1.45;padding-top:3px;">{b}</div></td></tr></table></td></tr>''' for c,h,b in feat)
tech=[('Animated GIFs','Gmail, Apple Mail, Outlook','The only motion Gmail plays. Built frame by frame in brand colours.'),
      ('Dark by design','Every client','Built dark, so Gmail\u2019s dark mode has little to flip. Key words are in the images, which it never recolours.'),
      ('Tap-to-answer quiz','Apple Mail / iOS Mail','Real buttons, no JavaScript: hidden checkboxes plus CSS. Gmail strips them, so it gets the GIF instead.'),
      ('CSS keyframes','Apple Mail / iOS Mail','The live bar above. Gmail has blocked keyframes since 2016.'),
      ('Client detection','Gmail vs Apple Mail','The badge at the top changes per app using selectors only that app understands.'),
      ('Under 20 KB of HTML','Gmail iOS','Gmail\u2019s iOS app can clip long emails; this one stays small.')]
trows=''.join(f'''<tr><td style="padding:12px 0;border-top:1px solid {L};{UI}">
<div style="font-size:15px;font-weight:600;color:{I};">{a} <span style="color:{T};font-weight:500;">&middot; {b}</span></div>
<div style="font-size:14px;color:{M};line-height:1.45;padding-top:3px;">{c}</div></td></tr>''' for a,b,c in tech)
opts=[('a','Nucleus'),('b','Mitochondria'),('c','Ribosome')]
labels=''.join(f'<label for="q{k}" class="opt o{k}" style="display:block;margin:0 0 10px;padding:16px 18px;border:2px solid {L};background:{P};color:{I};font-size:17px;font-weight:600;cursor:pointer;{UI}">{v}</label>' for k,v in opts)
radios=''.join(f'<input type="radio" name="q" id="q{k}" class="q{k}" style="display:none;">' for k,_ in opts)
res={'a':(C,'Not quite. The nucleus stores the instructions; it doesn\u2019t make the fuel.'),
     'b':(G,'Right. Mitochondria turn food into ATP, the fuel every cell spends.'),
     'c':(C,'Not quite. Ribosomes build proteins; the fuel comes from elsewhere.')}
results=''.join(f'<div class="r r{k}" style="display:none;padding:14px 16px;background:{c};color:{P};font-size:15px;font-weight:600;line-height:1.45;{UI}">{t}</div>' for k,(c,t) in res.items())
html=f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>Unspool</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600&family=Unbounded:wght@700&display=swap" rel="stylesheet">
<style>
:root{{color-scheme:dark;supported-color-schemes:dark;}}
@media (max-width:620px){{.col{{display:block!important;width:100%!important;}}.pad{{padding-left:20px!important;padding-right:20px!important;}}.reel{{width:240px!important;height:auto!important;}}.cc{{text-align:center!important;padding-bottom:24px!important;}}.h1{{font-size:28px!important;}}}}
u + .body .b-def{{display:none!important;}}
u + .body .b-gm{{display:inline!important;}}
.cta:hover{{background:{I}!important;}}
</style>
<style>
.ia:checked ~ .wrap .b-def{{display:none!important;}}
.ia:checked ~ .wrap .b-ap{{display:inline!important;}}
.ia:checked ~ .wrap .inter{{display:block!important;max-height:none!important;}}
.ia:checked ~ .wrap .fb{{display:none!important;}}
.qa:checked ~ .opts .oa,.qc:checked ~ .opts .oc{{background:{C}!important;border-color:{C}!important;color:{P}!important;}}
.qb:checked ~ .opts .ob{{background:{G}!important;border-color:{G}!important;color:{P}!important;}}
.qa:checked ~ .ra,.qb:checked ~ .rb,.qc:checked ~ .rc{{display:block!important;animation:up .35s ease-out both;}}
.bar{{animation:fill 6s linear infinite;}}
@keyframes fill{{from{{width:0%;}}to{{width:100%;}}}}
@keyframes up{{from{{opacity:0;transform:translateY(8px);}}to{{opacity:1;transform:translateY(0);}}}}
</style></head>
<body class="body" style="margin:0;padding:0;background:{P};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">Animated, dark by design, and you can tap the quiz in Apple Mail. One document into reels.&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<div style="background:{P};">
<input type="checkbox" class="ia" checked style="display:none!important;mso-hide:all;">
<div class="wrap">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{P}" style="background:{P};"><tr><td align="center" style="padding:0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td class="pad" style="padding:28px 32px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td><img src="https://raw.githubusercontent.com/edwardwaldman/unspool/qa/email-showcase/brand/email/email-header-logo-480x120.png" width="160" height="40" alt="unspool" style="display:block;border:0;width:160px;height:40px;"></td>
<td align="right" style="{UI}font-size:12px;font-weight:600;color:{T};letter-spacing:.06em;text-transform:uppercase;">
<span class="b-def">Built for every inbox</span><span class="b-gm" style="display:none;">Tuned for Gmail</span><span class="b-ap" style="display:none;">Apple Mail: full version</span></td></tr></table></td></tr>
<tr><td style="padding:0;border-top:4px solid {T};"><img src="{BASE}hero.gif" width="600" alt="A 40-page PDF unspools into three short reels. One document into reels." style="display:block;width:100%;max-width:600px;height:auto;border:0;background:{P};"></td></tr>
<tr><td class="pad" style="padding:34px 32px 8px;">
<div class="h1" style="{HD}font-size:32px;line-height:1.15;font-weight:700;color:{I};letter-spacing:-.02em;">Skip the 40&#8209;page read.</div>
<div style="{UI}font-size:17px;line-height:1.55;color:{I};padding-top:14px;">Drop in a PDF, your notes or a link. Unspool turns it into short reels you swipe through, with a quick check after each one.</div></td></tr>
<tr><td class="pad" style="padding:26px 32px 10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="col cc" width="270" valign="top" style="width:270px;"><img class="reel" src="{BASE}reel.gif" width="250" height="444" alt="A reel about cells with captions, then a quick check: mitochondria is the right answer." style="display:inline-block;width:250px;height:444px;border:2px solid {L};"></td>
<td class="col" valign="middle" style="padding-left:14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">{frows}</table></td></tr></table></td></tr>
<tr><td class="pad" style="padding:20px 32px 8px;">
<div class="fb" style="padding:18px;background:{S};border:2px solid {L};{UI}font-size:15px;line-height:1.5;color:{M};">Open this email in <b style="color:{I};">Apple Mail</b> and the quiz in the reel above becomes buttons you can tap, right here in the email.</div>
<div class="inter" style="display:none;max-height:0;overflow:hidden;mso-hide:all;background:{S};border:2px solid {L};padding:20px;">
<div style="height:6px;background:{L};margin-bottom:16px;"><div class="bar" style="height:6px;width:40%;background:{I};"></div></div>
<div style="{UI}font-size:13px;font-weight:600;color:{T};letter-spacing:.08em;">QUICK CHECK &middot; TAP AN ANSWER</div>
<div style="{HD}font-size:21px;line-height:1.3;color:{I};padding:8px 0 16px;">What makes most of a cell&rsquo;s energy?</div>
{radios}<div class="opts">{labels}</div>{results}</div></td></tr>
<tr><td class="pad" align="left" style="padding:26px 32px 34px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="cta" bgcolor="{T}" style="background:{T};">
<a href="https://www.unspool.cc" style="display:inline-block;padding:17px 30px;{UI}font-size:17px;font-weight:600;color:{P};text-decoration:none;">Turn a document into reels &rarr;</a></td></tr></table></td></tr>
<tr><td class="pad" style="padding:8px 32px 6px;"><div style="{UI}font-size:12px;font-weight:600;color:{T};letter-spacing:.08em;">WHAT THIS EMAIL IS DOING</div></td></tr>
<tr><td class="pad" style="padding:6px 32px 26px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">{trows}</table></td></tr>
<tr><td class="pad" style="padding:22px 32px 40px;border-top:1px solid {L};{UI}font-size:13px;line-height:1.5;color:{M};">A showcase sent to the owner of Unspool. <a href="https://www.unspool.cc" style="color:{M};">unspool.cc</a></td></tr>
</table></td></tr></table></div></div></body></html>'''
open('email.html','w').write(html)
txt='''Unspool: one document into reels.

Skip the 40-page read. Drop in a PDF, your notes or a link. Unspool turns it into short reels you swipe through, with a quick check after each one.

- Reels you swipe: a long read, cut into short reels with captions.
- Checks that explain: after each reel, one quick question, with why the answer is right.
- A streak to keep: come back each day; a weekly freeze covers a missed one.

Turn a document into reels: https://www.unspool.cc

This is a showcase email: animated GIFs, a dark design, a tap-to-answer quiz in Apple Mail, CSS animation, and client detection.
'''
open('email.txt','w').write(txt)
print(len(html.encode()))
