import { HttpClient } from '@angular/common/http';
import { computed, inject, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Observable, tap } from 'rxjs';
import { CombatPlayerUpdate, PlayerHpEvent, PlayerSpec, StatAllocationPayload } from '../models/player-spec.model';
import { groupAndSortInventory } from '../utils/wallet-grouping.util';
import { GroupedWalletCategory, WalletResponse } from '../models/player-wallet.model';

@Service()
export class PlayerService {
    private readonly http = inject(HttpClient)
    private readonly playerSignal = signal<PlayerSpec | null>(null);
    private readonly walletSignal = signal<WalletResponse | null>(null);

    readonly player = this.playerSignal.asReadonly();

    readonly wallet = computed<GroupedWalletCategory[] | null>(() => {
        const walletData = this.walletSignal();

        return walletData && groupAndSortInventory(walletData.items);
    });

    getPlayerSpec(): Observable<PlayerSpec> {
        return this.http.get<PlayerSpec>(`${environment.apiUrl}player`).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    getPlayerWallet(): Observable<WalletResponse> {
        return this.http.get<WalletResponse>(`${environment.apiUrl}wallet`).pipe(
            tap((state) => this.walletSignal.set(state))
        );
    }

    useItemWallet(playerWallerLineId: Number): Observable<Boolean> {
        return this.http.put<Boolean>(`${environment.apiUrl}wallet/item/use`, playerWallerLineId).pipe(
            tap((isSuccess) => {
                this.getPlayerSpec().subscribe();
                this.getPlayerWallet().subscribe();
            })
        );
    }

    deleteItemWallet(playerWallerLineId: Number): Observable<Boolean> {
        return this.http.delete<Boolean>(`${environment.apiUrl}wallet/item/delete/${playerWallerLineId}`).pipe(
            tap((isSuccess) => {
                this.getPlayerWallet().subscribe();
            })
        );
    }

    updatePlayerSpec(playload: StatAllocationPayload): Observable<PlayerSpec> {
        return this.http.put<PlayerSpec>(`${environment.apiUrl}player`, playload).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    applyCombatResult(combat: CombatPlayerUpdate): void {
        this.playerSignal.update((current) => {
            if (!current) return current;

            return {
                ...current,
                experienceGained: combat.experienceGained,
                statPointsGained: combat.statPointsGained
            };
        });
    }

    applyPlayerSpecResult(spec: PlayerSpec): void {
        this.playerSignal.update((current) => {
            if (!current) return current;

            return {
                ...current,
                ...spec
            };
        });
        //this.walletSignal.set(update.updatedWallet);
    }

    applyHpEvent(event: PlayerHpEvent): void {
        this.playerSignal.update((current) => {
            if (!current) {
                return current;
            }

            return {
                ...current,
                currentEndurance: event.currentEndurance,
            };
        });
    }

    applyWalletResult(wallet: WalletResponse): void {
        this.walletSignal.set(wallet);
    }
}
