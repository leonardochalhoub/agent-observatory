# Lição didática 120

Para estado lido concorrentemente, não escreva diretamente no arquivo final: a abertura para escrita pode truncá-lo antes da serialização. Grave o conteúdo completo num temporário exclusivo no mesmo diretório e publique com substituição atômica. Use nome único por escritor e teste que leitores observem sempre o estado antigo ou o novo, nunca JSON parcial.
