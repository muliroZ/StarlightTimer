UPDATE patente
SET imagem_titulo = '/progression/patentes/' || lower(replace(codigo, '_', '-')) || '.svg'
WHERE imagem_titulo IS NULL;

UPDATE insignia
SET icone = '/progression/insignias/' || lower(replace(codigo, '_', '-')) || '.svg'
WHERE icone IS NULL;

UPDATE constelacao
SET asset_svg = '/progression/constelacoes/' || lower(replace(codigo, '_', '-')) || '.svg'
WHERE asset_svg IS NULL;
