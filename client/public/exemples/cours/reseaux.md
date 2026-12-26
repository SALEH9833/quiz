TITRE : Les réseaux : du modèle OSI à TCP/IP
RÉSUMÉ : Comprendre comment les données voyagent : couches OSI, adresses IP, sous-réseaux, ports et protocoles.
DOMAINE : Réseau
MODULE : Réseaux informatiques
NIVEAU : FACILE

Un réseau relie des machines pour qu'elles échangent des données. Pour s'y retrouver, on découpe le travail en **couches** : chacune a son rôle et rend service à celle du dessus.

# Le modèle OSI en 7 couches
Niveau : Facile

1. Physique : les signaux (câble, Wi-Fi, fibre)
2. Liaison de données : les trames entre voisins, adresses MAC (Ethernet, switch)
3. Réseau : l'acheminement entre réseaux, adresses IP (routeur)
4. Transport : le dialogue de bout en bout, ports (TCP, UDP)
5. Session : ouvrir et fermer les échanges
6. Présentation : le format des données, le chiffrement
7. Application : les services utilisés (HTTP, DNS, SMTP)

:::astuce
Pour retenir l'ordre de 1 à 7 : « Pour Le Réseau, Tout Se Passe Automatiquement ».
:::

:::exercice
À quelle couche travaille un switch ? Et un routeur ?
:::

:::solution
Le switch travaille à la couche 2 (liaison, adresses MAC) ; le routeur à la couche 3 (réseau, adresses IP).
:::

:::question À quelle couche du modèle OSI se trouve l'adresse IP ?
- [ ] Couche 2, liaison
- [x] Couche 3, réseau
- [ ] Couche 4, transport
:::

:::question Combien de couches compte le modèle OSI ?
Le modèle OSI a [[7|sept]] couches.
:::

# Le modèle TCP/IP
Niveau : Facile

Internet utilise un modèle plus simple, en 4 couches :

- Accès réseau (OSI 1 et 2)
- Internet (OSI 3) : IP
- Transport (OSI 4) : TCP et UDP
- Application (OSI 5 à 7) : HTTP, DNS, SSH…

Quand vous envoyez une page, chaque couche ajoute son en-tête : c'est l'**encapsulation**. À l'arrivée, chaque couche retire le sien.

:::question HTTP appartient à quelle couche du modèle TCP/IP ?
- [ ] Internet
- [ ] Transport
- [x] Application
:::

:::question Complétez
Chaque couche ajoute son en-tête aux données : c'est l'[[encapsulation]].
:::

# Adresses IPv4 et masques
Niveau : Moyen

Une adresse IPv4 fait 32 bits, écrits en 4 nombres de 0 à 255 : 192.168.1.10. Le **masque** dit quelle partie désigne le réseau et quelle partie désigne la machine.

- 192.168.1.10/24 : les 24 premiers bits sont le réseau (masque 255.255.255.0)
- adresse du réseau : 192.168.1.0 ; adresse de diffusion : 192.168.1.255
- machines possibles : 2^8 - 2 = 254

:::attention
Les adresses 10.0.0.0/8, 172.16.0.0/12 et 192.168.0.0/16 sont **privées** : elles ne circulent pas sur Internet, la box les traduit (NAT).
:::

:::exercice
Pour 172.16.5.20/16 : quelle est l'adresse du réseau, l'adresse de diffusion, et combien de machines peut-on y mettre ?
:::

:::solution
Réseau 172.16.0.0, diffusion 172.16.255.255, 2^16 - 2 = 65 534 machines.
:::

Calculez-le vous-même avec Python :

:::terminal python
import ipaddress
reseau = ipaddress.ip_network("192.168.1.0/24")
print("Masque :", reseau.netmask)
print("Diffusion :", reseau.broadcast_address)
print("Machines :", reseau.num_addresses - 2)
--- attendu
Masque : 255.255.255.0
Diffusion : 192.168.1.255
Machines : 254
:::

:::question Laquelle de ces adresses est privée ?
- [ ] 8.8.8.8
- [x] 192.168.1.20
- [ ] 41.250.10.3
--- explication
192.168.0.0/16, 10.0.0.0/8 et 172.16.0.0/12 sont réservées aux réseaux privés.
:::

:::question Complétez le masque d'un /24
255.255.255.[[0]]
:::

# Découper en sous-réseaux
Niveau : Moyen

On découpe un réseau en sous-réseaux en « empruntant » des bits à la partie machine. Un /24 coupé en 4 donne 4 réseaux /26 de 62 machines chacun.

:::terminal python
import ipaddress
for sous in ipaddress.ip_network("192.168.1.0/24").subnets(new_prefix=26):
    print(sous, "->", sous.num_addresses - 2, "machines")
--- attendu
192.168.1.0/26 -> 62 machines
192.168.1.64/26 -> 62 machines
192.168.1.128/26 -> 62 machines
192.168.1.192/26 -> 62 machines
:::

:::exercice
Modifiez le programme pour découper le même réseau en 8 sous-réseaux. Quel préfixe faut-il ?
:::

:::solution
8 = 2^3 : on emprunte 3 bits, donc /27 (30 machines chacun) : new_prefix=27.
:::

:::question Combien de machines dans un sous-réseau /26 ?
- [ ] 64
- [x] 62
- [ ] 30
--- explication
2^(32-26) = 64 adresses, moins l'adresse du réseau et celle de diffusion : 62.
:::

# Ports, TCP et UDP
Niveau : Difficile

L'adresse IP désigne la machine, le **port** désigne le service sur cette machine.

- TCP : connexion établie (poignée de main SYN, SYN-ACK, ACK), fiable et ordonnée : web, SSH, e-mail
- UDP : sans connexion, rapide, sans garantie : DNS, vidéo en direct, jeux
- ports courants : HTTP 80, HTTPS 443, SSH 22, DNS 53, SMTP 25

:::exercice
Pourquoi un appel vidéo utilise-t-il plutôt UDP que TCP ?
:::

:::solution
Une image en retard ne sert plus à rien : mieux vaut la perdre et passer à la suivante (UDP) que tout bloquer pour la renvoyer (TCP).
:::

:::terminal python
ports = {"HTTP": 80, "HTTPS": 443, "SSH": 22, "DNS": 53}
for service, port in sorted(ports.items(), key=lambda x: x[1]):
    print(f"{port:>4}  {service}")
:::

:::question Quel protocole utilise une poignée de main SYN, SYN-ACK, ACK ?
- [x] TCP
- [ ] UDP
- [ ] IP
:::

:::question Complétez les ports
HTTPS utilise le port [[443]], SSH le port [[22]].
:::
