import { Component, computed, input, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { LabelModule } from 'primeng/label';
import { form, FormField, min, submit, validate } from '@angular/forms/signals';
import { StatAllocationPayload } from '../../models/player-spec.model';

@Component({
  imports: [DialogModule, ButtonModule, InputTextModule, LabelModule, FormField],
  selector: 'app-stat-points-form',
  styleUrl: './stat-points-form.scss',
  templateUrl: './stat-points-form.html',
  standalone: true,
})
export class StatPointsForm {
    visible: boolean = false;

    availablePoints = input.required<number>();
    baseStrength = input<number>(0);
    baseDexterity = input<number>(0);
    baseEndurance = input<number>(0);

    allocated = output<StatAllocationPayload>();

    private readonly allocationModel = signal({
      strength: 0,
      dexterity: 0,
      endurance: 0,
    });

    readonly statForm = form(this.allocationModel, (path) => {
      min(path.strength, 0, { message: 'La force ajoutée ne peut pas être négative.' });
      min(path.dexterity, 0, { message: 'La dextérité ajoutée ne peut pas être négative.' });
      min(path.endurance, 0, { message: 'L’endurance ajoutée ne peut pas être négative.' });

      validate(path, ({ valueOf }) => {
        const total =
          Number(valueOf(path.strength) || 0) +
          Number(valueOf(path.dexterity) || 0) +
          Number(valueOf(path.endurance) || 0);
        const max = this.availablePoints();

        if (total > max) {
          return {
            kind: 'exceedsAvailablePoints',
            message: `Total attribué (${total}) supérieur aux points disponibles (${max}).`,
          };
        }
        return null;
      });
    });

    readonly allocatedTotal = computed(() => {
      const { strength, dexterity, endurance } = this.allocationModel();
      return Number(strength || 0) + Number(dexterity || 0) + Number(endurance || 0);
    });

    readonly remainingPoints = computed(() => {
      return this.availablePoints() - this.allocatedTotal();
    });

    cancelForm(): void {
      this.allocationModel.set({ strength: 0, dexterity: 0, endurance: 0 });
      this.statForm().reset();
      this.visible = false;
    }

    onSubmit(event: Event) {
      event.preventDefault();

      if (this.allocatedTotal() === 0) {
        return;
      }

      submit(this.statForm, {
        action: async () => {
          const { strength, dexterity, endurance } = this.allocationModel();
          this.allocated.emit({
            strengthAdded: Number(strength),
            dexterityAdded: Number(dexterity),
            enduranceAdded: Number(endurance),
          });
          this.cancelForm();
        }
      });
    }
}
