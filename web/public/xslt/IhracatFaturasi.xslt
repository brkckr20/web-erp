<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:n1="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
  exclude-result-prefixes="n1 cac cbc">

  <xsl:output method="html" encoding="UTF-8" indent="no"/>
  <xsl:decimal-format name="tr" decimal-separator="," grouping-separator="."/>

  <!-- Birim etiketleri -->
  <xsl:template name="BirimAd">
    <xsl:param name="kod"/>
    <xsl:choose>
      <xsl:when test="$kod='KGM'">KG</xsl:when>
      <xsl:when test="$kod='MTR'">MT</xsl:when>
      <xsl:when test="$kod='TNE'">TON</xsl:when>
      <xsl:when test="$kod='LTR'">LT</xsl:when>
      <xsl:when test="$kod='C62'">ADET</xsl:when>
      <xsl:when test="$kod='NAR'">ADET</xsl:when>
      <xsl:when test="$kod='BX'">KOLİ</xsl:when>
      <xsl:otherwise><xsl:value-of select="$kod"/></xsl:otherwise>
    </xsl:choose>
  </xsl:template>

  <!-- Adres metni -->
  <xsl:template name="Adres">
    <xsl:param name="adres"/>
    <xsl:if test="$adres">
      <xsl:if test="$adres/cbc:StreetName">
        <div><xsl:value-of select="$adres/cbc:StreetName"/></div>
      </xsl:if>
      <div>
        <xsl:if test="$adres/cbc:CitySubdivisionName">
          <xsl:value-of select="$adres/cbc:CitySubdivisionName"/>
          <xsl:text> / </xsl:text>
        </xsl:if>
        <xsl:value-of select="$adres/cbc:CityName"/>
        <xsl:if test="$adres/cbc:PostalZone">
          <xsl:text> - </xsl:text>
          <xsl:value-of select="$adres/cbc:PostalZone"/>
        </xsl:if>
      </div>
      <xsl:if test="$adres/cac:Country/cbc:Name">
        <div><xsl:value-of select="$adres/cac:Country/cbc:Name"/></div>
      </xsl:if>
    </xsl:if>
  </xsl:template>

  <xsl:template match="/">
    <div class="ihracat-fatura">
      <style type="text/css">
        @page {
          size: A4;
          margin: 7mm 7mm 14mm 7mm;
          @bottom-left {
            content: "Bu e-Fatura simülasyon ortamında oluşturulmuştur.";
            width: 62%;
            font-family: Tahoma, Arial, "Segoe UI", sans-serif;
            font-size: 7px;
            color: #8a6b77;
            border-top: 2px solid #dcc6ce;
            padding-top: 1mm;
          }
          @bottom-right {
            content: "Sayfa " counter(page) " / " counter(pages);
            width: 38%;
            font-family: Tahoma, Arial, "Segoe UI", sans-serif;
            font-size: 7px;
            color: #8a6b77;
            text-align: right;
            border-top: 2px solid #dcc6ce;
            padding-top: 1mm;
          }
        }
        .ihracat-fatura {
          position: relative;
          width: 100%;
          max-width: 196mm;
          margin: 0 auto;
          background: #ffffff;
          color: #2b2024;
          font-family: Tahoma, Arial, "Segoe UI", sans-serif;
          font-size: 9px;
          line-height: 1.35;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .ihracat-fatura table { border-collapse: collapse; width: 100%; }
        .ihracat-fatura .sag { text-align: right; }
        .ihracat-fatura .orta { text-align: center; }

        /* Üst bant */
        .ihracat-fatura .ust { margin-bottom: 3mm; }
        .ihracat-fatura .ust > tbody > tr > td { vertical-align: top; padding: 0; }
        .ihracat-fatura .bant {
          position: relative;
          height: 25mm;
          background: #5b2c40;
          background-image: linear-gradient(115deg, #6e3a4f 0, #6e3a4f 28%, #5b2c40 28%, #5b2c40 100%);
          border-radius: 1.5mm;
        }
        .ihracat-fatura .logo-alan {
          position: absolute;
          left: 0;
          top: 0;
          bottom: 0;
          width: 58mm;
          background: #ffffff;
          border-radius: 0 22mm 22mm 0 / 0 12mm 12mm 0;
          text-align: center;
        }
        .ihracat-fatura .logo-yazi {
          display: block;
          margin-top: 6mm;
          font-family: Georgia, "Times New Roman", serif;
          font-size: 21px;
          font-weight: bold;
          letter-spacing: 2px;
          color: #5b2c40;
        }
        .ihracat-fatura .logo-alt {
          display: block;
          margin-top: 0.5mm;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 7px;
          letter-spacing: 3px;
          color: #8a6b77;
        }
        .ihracat-fatura .baslik {
          position: absolute;
          right: 7mm;
          top: 5.5mm;
          text-align: right;
          color: #ffffff;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 17px;
          font-weight: bold;
          line-height: 1.15;
          letter-spacing: 0.6px;
        }
        .ihracat-fatura .baslik .en {
          display: block;
          font-size: 12px;
          font-weight: normal;
          letter-spacing: 2px;
        }
        .ihracat-fatura .qr-hucre { width: 27mm; padding-left: 3mm; }
        .ihracat-fatura .qr-hucre canvas { width: 26mm; height: 26mm; display: block; }

        /* Taraflar */
        .ihracat-fatura .unvan { font-size: 9.5px; font-weight: bold; color: #47202f; }
        .ihracat-fatura .kucuk { font-size: 8.2px; color: #4a3b40; }
        .ihracat-fatura .etiket-kalin { font-weight: bold; color: #47202f; }

        .ihracat-fatura .rozet {
          width: 24mm;
          height: 24mm;
          margin: 1.5mm auto 0;
          border: 1.1mm solid #5b2c40;
          border-radius: 50%;
          background: #ffffff;
          text-align: center;
        }
        .ihracat-fatura .rozet .e {
          display: block;
          margin-top: 4.6mm;
          font-size: 19px;
          font-weight: bold;
          line-height: 1;
          color: #5b2c40;
        }
        .ihracat-fatura .rozet .ad {
          display: block;
          margin-top: 0.5mm;
          font-size: 6.2px;
          letter-spacing: 0.3px;
          color: #5b2c40;
        }
        .ihracat-fatura .rozet-alt {
          margin-top: 1mm;
          text-align: center;
          font-size: 8px;
          font-weight: bold;
          color: #7c4b5e;
        }

        /* Belge özeti */
        .ihracat-fatura .ozet {
          width: 100mm;
          margin-top: 2.5mm;
          padding-top: 1.5mm;
          border-top: 1px solid #dcc6ce;
          font-size: 8.2px;
        }
        .ihracat-fatura .ozet .ozet-satir { margin-bottom: 0.4mm; }
        .ihracat-fatura .ozet .ozet-etiket {
          display: inline-block;
          width: 22mm;
          font-weight: bold;
          color: #47202f;
        }

        /* Kalem tablosu */
        .ihracat-fatura .kalemler { margin-top: 2.5mm; border: 1px solid #c9a9b5; }
        .ihracat-fatura .kalemler th {
          background: #5b2c40;
          color: #ffffff;
          font-size: 7.8px;
          font-weight: bold;
          padding: 1.6mm 1mm;
          border-right: 1px solid rgba(255, 255, 255, 0.35);
          border-bottom: 1px solid #5b2c40;
          text-align: center;
        }
        .ihracat-fatura .kalemler th:last-child { border-right: 0; }
        .ihracat-fatura .kalemler td {
          padding: 1.5mm 1mm;
          font-size: 7.8px;
          vertical-align: top;
          border-right: 1px solid #e8d8de;
          border-bottom: 1px solid #e8d8de;
        }
        .ihracat-fatura .kalemler td:last-child { border-right: 0; }
        .ihracat-fatura .kalemler tbody tr:nth-child(even) td { background: #faf4f6; }
        .ihracat-fatura .kalem-kod { display: block; font-size: 6.8px; color: #8a6b77; }

        /* Toplam */
        .ihracat-fatura .toplam { width: 84mm; margin: 1.5mm 0 0 auto; }
        .ihracat-fatura .toplam td {
          border: 1px solid #5b2c40;
          padding: 1.3mm 2mm;
          font-size: 8.2px;
          font-weight: bold;
        }
        .ihracat-fatura .toplam .toplam-etiket { text-align: right; background: #f7eff2; color: #47202f; }
        .ihracat-fatura .toplam .deger { width: 32mm; text-align: right; white-space: nowrap; }
        .ihracat-fatura .toplam .genel td { background: #5b2c40; color: #ffffff; font-size: 9px; }
        .ihracat-fatura .toplam .genel .toplam-etiket { background: #5b2c40; color: #ffffff; }

        /* İmzalar */
        .ihracat-fatura .imzalar { margin-top: 14mm; }
        .ihracat-fatura .imzalar td {
          width: 50%;
          height: 15mm;
          padding: 1.5mm;
          border: 1px solid #dcc6ce;
          vertical-align: bottom;
          text-align: center;
          font-size: 8px;
          color: #4a3b40;
        }

        /* Alt blok */
        .ihracat-fatura .dip { margin-top: 6mm; border: 1px solid #5b2c40; }
        .ihracat-fatura .dip .dip-bas td {
          background: #5b2c40;
          color: #ffffff;
          text-align: center;
          font-weight: bold;
          font-size: 8.5px;
          padding: 1.5mm 1mm;
          border-right: 1px solid rgba(255, 255, 255, 0.35);
        }
        .ihracat-fatura .dip .dip-bas td:last-child { border-right: 0; }
        .ihracat-fatura .dip .dip-govde td {
          width: 50%;
          height: 15mm;
          vertical-align: top;
          padding: 2mm;
          font-size: 8px;
          border-right: 1px solid #dcc6ce;
        }
        .ihracat-fatura .dip .dip-govde td:last-child { border-right: 0; }

        .ihracat-fatura .sayfa-alti { margin-top: 2mm; }
        .ihracat-fatura .sayfa-alti td {
          font-size: 7px;
          color: #8a6b77;
          padding-top: 1mm;
          border-top: 2px solid #dcc6ce;
        }

        @media print {
          .ihracat-fatura { max-width: none; }
          .ihracat-fatura .kalemler tr { page-break-inside: avoid; }
          .ihracat-fatura .sayfa-alti { display: none; }
        }
      </style>

      <xsl:for-each select="n1:Invoice">
        <xsl:variable name="sat" select="cac:AccountingSupplierParty/cac:Party"/>
        <xsl:variable name="alc" select="cac:AccountingCustomerParty/cac:Party"/>
        <xsl:variable name="satAdres" select="$sat/cac:PostalAddress"/>
        <xsl:variable name="alcAdres" select="$alc/cac:PostalAddress"/>
        <xsl:variable name="para" select="cbc:DocumentCurrencyCode"/>
        <xsl:variable name="kur" select="cac:PricingExchangeRate/cbc:CalculationRate"/>
        <xsl:variable name="qr"
          select="concat(
            '{&quot;vkntckn&quot;:&quot;', $sat/cac:PartyIdentification/cbc:ID,
            '&quot;,&quot;avkntckn&quot;:&quot;', $alc/cac:PartyIdentification/cbc:ID,
            '&quot;,&quot;senaryo&quot;:&quot;', cbc:ProfileID,
            '&quot;,&quot;tip&quot;:&quot;FATURA',
            '&quot;,&quot;tarih&quot;:&quot;', cbc:IssueDate,
            '&quot;,&quot;no&quot;:&quot;', cbc:ID,
            '&quot;,&quot;ettn&quot;:&quot;', cbc:UUID,
            '&quot;,&quot;tutar&quot;:&quot;', format-number(number(cac:LegalMonetaryTotal/cbc:PayableAmount), '0.00'),
            '&quot;,&quot;kdv&quot;:&quot;', format-number(number(cac:TaxTotal/cbc:TaxAmount), '0.00'),
            '&quot;}')"/>

        <!-- Üst bant + karekod -->
        <table class="ust">
          <tr>
            <td>
              <div class="bant" style="margin-right:4px">
                <div class="logo-alan">
                  <span class="logo-yazi">NAKOSAN</span>
                  <span class="logo-alt">TEXTILE</span>
                </div>
                <div class="baslik">
                  e-FATURA
                  <span class="en">e-INVOICE</span>
                </div>
              </div>
            </td>
            <td class="qr-hucre">
              <canvas data-qr="{$qr}"></canvas>
            </td>
          </tr>
        </table>

        <!-- Satıcı / rozet / belge bilgileri -->
        <div style="display:flex;align-items:center;justify-content:space-between; width:100%">
          <div style="width:42%">
            <div class="unvan">
              <xsl:choose>
                <xsl:when test="$sat/cac:PartyName/cbc:Name">
                  <xsl:value-of select="$sat/cac:PartyName/cbc:Name"/>
                </xsl:when>
                <xsl:otherwise>
                  <xsl:value-of select="$sat/cac:PartyLegalEntity/cbc:RegistrationName"/>
                </xsl:otherwise>
              </xsl:choose>
            </div>
            <div class="kucuk" style="margin-top:4px">
              <span class="etiket-kalin">Adres :</span>
            </div>
            <div class="kucuk">
              <xsl:call-template name="Adres">
                <xsl:with-param name="adres" select="$satAdres"/>
              </xsl:call-template>
            </div>
            <div class="kucuk">
              <span class="etiket-kalin">Vergi Dairesi : </span>
              <xsl:choose>
                <xsl:when test="$sat/cac:PartyTaxScheme/cbc:RegistrationName">
                  <xsl:value-of select="$sat/cac:PartyTaxScheme/cbc:RegistrationName"/>
                </xsl:when>
                <xsl:otherwise>
                  <xsl:value-of select="$sat/cac:PartyTaxScheme/cac:TaxScheme/cbc:Name"/>
                </xsl:otherwise>
              </xsl:choose>
            </div>
            <div class="kucuk">
              <span class="etiket-kalin">VKN/TCKN:</span>
              <xsl:text> </xsl:text>
              <xsl:value-of select="$sat/cac:PartyIdentification/cbc:ID"/>
            </div>
          </div>
          <div style="width:18%">
            <div class="rozet">
              <span class="e">e</span>
              <span class="ad">FATURA</span>
            </div>
            <div class="rozet-alt">e-Fatura</div>
          </div>
          <div style="width:40%">
            <table>
              <tr>
                <td width="78px" style="border:1px solid #5b2c40; padding:2px">Özelleştirme No</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px"><xsl:value-of select="cbc:CustomizationID"/></td>
              </tr>
              <tr>
                <td style="border:1px solid #5b2c40; padding:2px">Senaryo</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px"><xsl:value-of select="cbc:ProfileID"/></td>
              </tr>
              <tr>
                <td style="border:1px solid #5b2c40; padding:2px">Fatura Tipi</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px"><xsl:value-of select="cbc:InvoiceTypeCode"/></td>
              </tr>
              <tr>
                <td style="border:1px solid #5b2c40; padding:2px">Fatura No</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px"><xsl:value-of select="cbc:ID"/></td>
              </tr>
              <tr>
                <td style="border:1px solid #5b2c40; padding:2px">Fatura Tarihi</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px">
                  <xsl:value-of select="concat(substring(cbc:IssueDate,9,2),'.',substring(cbc:IssueDate,6,2),'.',substring(cbc:IssueDate,1,4))"/>
                  <xsl:if test="cbc:IssueTime">
                    <xsl:text> || </xsl:text>
                    <xsl:value-of select="cbc:IssueTime"/>
                  </xsl:if>
                </td>
              </tr>
              <tr>
                <td style="border:1px solid #5b2c40; padding:2px">Para Birimi</td>
                <td style="border:1px solid #5b2c40;width:4px">:</td>
                <td style="border:1px solid #5b2c40;padding:2px"><xsl:value-of select="$para"/></td>
              </tr>
            </table>
          </div>
        </div>

        <!-- Alıcı Bilgileri -->
        <div class="ozet" style="width:100%">
          <div class="ozet-etiket"><b>SAYIN</b></div>
          <div>
            <xsl:choose>
              <xsl:when test="$alc/cac:PartyLegalEntity/cbc:RegistrationName">
                <xsl:value-of select="$alc/cac:PartyLegalEntity/cbc:RegistrationName"/>
              </xsl:when>
              <xsl:otherwise>
                <xsl:value-of select="$alc/cac:PartyName/cbc:Name"/>
              </xsl:otherwise>
            </xsl:choose>
          </div>
          <div>
            <b>Adres</b>
            <xsl:call-template name="Adres">
              <xsl:with-param name="adres" select="$alcAdres"/>
            </xsl:call-template>
          </div>
          <div>
            <span class="etiket-kalin">VKN/TCKN : </span>
            <xsl:value-of select="$alc/cac:PartyIdentification/cbc:ID"/>
            <xsl:if test="$alc/cac:PartyTaxScheme/cbc:RegistrationName">
              <xsl:text>  </xsl:text>
              <span class="etiket-kalin">Vergi Dairesi : </span>
              <xsl:value-of select="$alc/cac:PartyTaxScheme/cbc:RegistrationName"/>
            </xsl:if>
          </div>
        </div>

        <!-- Belge özeti -->
        <div class="ozet" style="width:100%">
          <div class="ozet-satir"><span class="ozet-etiket">Ettn</span>: <xsl:value-of select="cbc:UUID"/></div>
          <xsl:if test="cac:OrderReference/cbc:ID">
            <div class="ozet-satir"><span class="ozet-etiket">Sevk No</span>: <xsl:value-of select="cac:OrderReference/cbc:ID"/></div>
          </xsl:if>
        </div>

        <!-- Kalemler -->
        <table class="kalemler">
          <colgroup>
            <col style="width: 2%;"/>
            <col style="width: 18%;"/>
            <col style="width: 17%;"/>
            <col style="width: 6%;"/>
            <col style="width: 7%;"/>
            <col style="width: 7%;"/>
            <col style="width: 9%;"/>
            <col style="width: 5%;"/>
            <col style="width: 10%;"/>
            <col style="width: 9%;"/>
            <col style="width: 10%;"/>
          </colgroup>
          <thead>
            <tr>
              <th class="orta">#</th>
              <th>Mal / Hizmet</th>
              <th>Açıklama</th>
              <th class="orta">Birim</th>
              <th class="orta">Miktar</th>
              <th class="orta">Kur</th>
              <th class="orta">Birim Fiyat (<xsl:value-of select="$para"/>)</th>
              <th class="orta">KDV %</th>
              <th class="orta">Matrah (<xsl:value-of select="$para"/>)</th>
              <th class="orta">KDV (<xsl:value-of select="$para"/>)</th>
              <th class="orta">Toplam (<xsl:value-of select="$para"/>)</th>
            </tr>
          </thead>
          <tbody>
            <xsl:for-each select="cac:InvoiceLine">
              <xsl:variable name="itm" select="cac:Item"/>
              <tr>
                <td class="orta"><xsl:value-of select="position()"/></td>
                <td>
                  <xsl:choose>
                    <xsl:when test="$itm/cbc:Description">
                      <xsl:value-of select="$itm/cbc:Description"/>
                    </xsl:when>
                    <xsl:otherwise>
                      <xsl:value-of select="$itm/cbc:Name"/>
                    </xsl:otherwise>
                  </xsl:choose>
                  <xsl:if test="$itm/cac:SellersItemIdentification/cbc:ID">
                    <span class="kalem-kod"><xsl:value-of select="$itm/cac:SellersItemIdentification/cbc:ID"/></span>
                  </xsl:if>
                </td>
                <td>
                  <xsl:value-of select="$itm/cbc:Description"/>
                  <xsl:if test="cbc:Note">
                    <xsl:if test="$itm/cbc:Description">
                      <xsl:text> | </xsl:text>
                    </xsl:if>
                    <xsl:value-of select="cbc:Note"/>
                  </xsl:if>
                </td>
                <td class="orta">
                  <xsl:call-template name="BirimAd">
                    <xsl:with-param name="kod" select="cbc:InvoicedQuantity/@unitCode"/>
                  </xsl:call-template>
                </td>
                <td class="sag">
                  <xsl:value-of select="format-number(number(cbc:InvoicedQuantity), '#.##0,00##', 'tr')"/>
                </td>
                <td class="sag">
                  <xsl:choose>
                    <xsl:when test="$kur">
                      <xsl:value-of select="format-number(number($kur), '#.##0,0000', 'tr')"/>
                    </xsl:when>
                    <xsl:otherwise>-</xsl:otherwise>
                  </xsl:choose>
                </td>
                <td class="sag">
                  <xsl:value-of select="format-number(number(cac:Price/cbc:PriceAmount), '#.##0,00##', 'tr')"/>
                </td>
                <td class="orta">
                  <xsl:value-of select="format-number(number(cac:TaxTotal/cac:TaxSubtotal/cbc:Percent), '0,0#', 'tr')"/>
                </td>
                <td class="sag">
                  <xsl:value-of select="format-number(number(cbc:LineExtensionAmount), '#.##0,00', 'tr')"/>
                </td>
                <td class="sag">
                  <xsl:value-of select="format-number(number(cac:TaxTotal/cbc:TaxAmount), '#.##0,00', 'tr')"/>
                </td>
                <td class="sag">
                  <xsl:value-of select="format-number(number(cbc:LineExtensionAmount) + number(cac:TaxTotal/cbc:TaxAmount), '#.##0,00', 'tr')"/>
                </td>
              </tr>
            </xsl:for-each>
            <xsl:if test="count(cac:InvoiceLine)=0">
              <tr>
                <td colspan="11" class="orta">Kalem bulunmuyor</td>
              </tr>
            </xsl:if>
          </tbody>
        </table>

        <!-- Toplamlar -->
        <table class="toplam">
          <xsl:for-each select="cac:TaxTotal/cac:TaxSubtotal">
            <tr>
              <td class="toplam-etiket">
                KDV %<xsl:value-of select="format-number(number(cbc:Percent), '0,0#', 'tr')"/>
                <xsl:text> (Matrah: </xsl:text>
                <xsl:value-of select="format-number(number(cbc:TaxableAmount), '#.##0,00', 'tr')"/>
                <xsl:text> </xsl:text>
                <xsl:value-of select="$para"/>
                <xsl:text>)</xsl:text>
              </td>
              <td class="deger">
                <xsl:value-of select="format-number(number(cbc:TaxAmount), '#.##0,00', 'tr')"/>
                <xsl:text> </xsl:text>
                <xsl:value-of select="$para"/>
              </td>
            </tr>
          </xsl:for-each>
          <tr>
            <td class="toplam-etiket">Ara Toplam</td>
            <td class="deger">
              <xsl:value-of select="format-number(number(cac:LegalMonetaryTotal/cbc:LineExtensionAmount), '#.##0,00', 'tr')"/>
              <xsl:text> </xsl:text>
              <xsl:value-of select="$para"/>
            </td>
          </tr>
          <xsl:if test="number(cac:LegalMonetaryTotal/cbc:AllowanceTotalAmount) &gt; 0">
            <tr>
              <td class="toplam-etiket">İskonto</td>
              <td class="deger">
                <xsl:value-of select="format-number(number(cac:LegalMonetaryTotal/cbc:AllowanceTotalAmount), '#.##0,00', 'tr')"/>
                <xsl:text> </xsl:text>
                <xsl:value-of select="$para"/>
              </td>
            </tr>
          </xsl:if>
          <tr>
            <td class="toplam-etiket">KDV Toplamı</td>
            <td class="deger">
              <xsl:value-of select="format-number(number(cac:TaxTotal/cbc:TaxAmount), '#.##0,00', 'tr')"/>
              <xsl:text> </xsl:text>
              <xsl:value-of select="$para"/>
            </td>
          </tr>
          <tr class="genel">
            <td class="toplam-etiket">Genel Toplam</td>
            <td class="deger">
              <xsl:value-of select="format-number(number(cac:LegalMonetaryTotal/cbc:PayableAmount), '#.##0,00', 'tr')"/>
              <xsl:text> </xsl:text>
              <xsl:value-of select="$para"/>
            </td>
          </tr>
        </table>

        <!-- İmzalar -->
        <table class="imzalar">
          <tr>
            <td>Düzenleyen (Satıcı)<br/><br/>Ad Soyad / İmza / Kaşe</td>
            <td>Alıcı<br/><br/>Ad Soyad / İmza / Kaşe</td>
          </tr>
        </table>

        <!-- Alt blok -->
        <table class="dip">
          <tr class="dip-bas">
            <td>Açıklamalar</td>
            <td>Belge Bilgileri</td>
          </tr>
          <tr class="dip-govde">
            <td>
              <xsl:choose>
                <xsl:when test="cbc:Note">
                  <div>Not: <xsl:value-of select="cbc:Note"/></div>
                </xsl:when>
                <xsl:otherwise>-</xsl:otherwise>
              </xsl:choose>
              <div>Kalem Sayısı : <xsl:value-of select="count(cac:InvoiceLine)"/></div>
              <xsl:if test="cac:PricingExchangeRate/cbc:CalculationRate">
                <div>
                  Kur : 1 <xsl:value-of select="cac:PricingExchangeRate/cbc:SourceCurrencyCode"/>
                  = <xsl:value-of select="format-number(number(cac:PricingExchangeRate/cbc:CalculationRate), '#.##0,0000', 'tr')"/>
                  <xsl:text> </xsl:text>
                  <xsl:value-of select="cac:PricingExchangeRate/cbc:TargetCurrencyCode"/>
                </div>
              </xsl:if>
            </td>
            <td>
              <div><span class="etiket-kalin">Senaryo:</span> <xsl:value-of select="cbc:ProfileID"/></div>
              <div><span class="etiket-kalin">Özelleştirme No:</span> <xsl:value-of select="cbc:CustomizationID"/></div>
              <div><span class="etiket-kalin">Fatura Tipi:</span> <xsl:value-of select="cbc:InvoiceTypeCode"/></div>
              <div><span class="etiket-kalin">Para Birimi:</span> <xsl:value-of select="$para"/></div>
            </td>
          </tr>
        </table>

        <table class="sayfa-alti">
          <tr>
            <td>Bu e-Fatura simülasyon ortamında oluşturulmuştur.</td>
            <td class="sag"></td>
          </tr>
        </table>
      </xsl:for-each>
    </div>
  </xsl:template>
</xsl:stylesheet>
