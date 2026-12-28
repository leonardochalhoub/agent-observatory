# Lição didática 084

Ajuste o tempo de espera do comando de entrega ao tempo observado do CI. Defina-o desde a primeira execução; se a espera terminar antes do CI, retome a mesma versão sem criar outro commit nem reiniciar os checks. Se o processo auxiliar falhar ao ler estado parcial, repita o comando de espera com os mesmos argumentos e registre separadamente o defeito do leitor.
