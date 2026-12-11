import { HttpClient } from '@angular/common/http';
import { inject, Service, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Observable, tap } from 'rxjs';
import { CombatPlayerUpdate, PlayerSpec, StatAllocationPayload } from '../models/player-spec.model';

@Service()
export class PlayerService {
    private readonly http = inject(HttpClient)
    private readonly playerSignal = signal<PlayerSpec | null>(null);

    readonly player = this.playerSignal.asReadonly();

    getPlayerSpec(): Observable<PlayerSpec> {
        return this.http.get<PlayerSpec>(`${environment.apiUrl}player`).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    updatePlayerSpec(playload: StatAllocationPayload): Observable<PlayerSpec> {
        return this.http.put<PlayerSpec>(`${environment.apiUrl}player`, playload).pipe(
            tap((state) => this.playerSignal.set(state))
        );
    }

    applyCombatResult(combat: CombatPlayerUpdate): void {
        //console.log(combat)
        this.playerSignal.update((current) => {
            if (!current) return current;


            console.log(combat)

            return {
                ...current,
                currentEndurance: combat.currentEndurance,
                experienceGained: combat.experienceGained,
                level: combat.level,
                currentLevelExperience: combat.currentLevelExperience,
                maxCurrentLevelExperience: combat.maxCurrentLevelExperience,
                availableStatPoints: combat.availableStatPoints,
                statPointsGained: combat.statPointsGained
            };
        });
    }
}
