import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { LabelModule } from 'primeng/label';

@Component({
  imports: [DialogModule, ButtonModule, InputTextModule, LabelModule, FormsModule],
  selector: 'app-stat-points-form',
  styleUrl: './stat-points-form.scss',
  templateUrl: './stat-points-form.html',
  standalone: true,
})
export class StatPointsForm {
    visible: boolean = false;
    name: string = 'Amanda Miller';
    email: string = 'amanda@example.com';
}
