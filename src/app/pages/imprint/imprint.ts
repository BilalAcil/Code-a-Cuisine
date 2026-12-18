import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LEGAL_INFO } from '../../data/legal-info';

/** Imprint (Impressum) with the legal information of the website. Linked from the start page. */
@Component({
  selector: 'app-imprint',
  imports: [RouterLink],
  templateUrl: './imprint.html',
  styleUrls: ['./imprint.scss', './imprint.mobile.scss'],
})
export class Imprint {
  /** Name, address and contact details of the person responsible. */
  protected readonly info = LEGAL_INFO;
}
