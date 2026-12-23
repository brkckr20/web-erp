<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:inv="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
  exclude-result-prefixes="inv cac cbc">
  <xsl:output method="html" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html>
      <head>
        <title>Fatura</title>
        <style type="text/css">
          body { font-family: Arial, Helvetica, sans-serif; color: #222; margin: 24px; }
          .fatura { max-width: 900px; margin: 0 auto; }
          .baslik { display: flex; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 12px; margin-bottom: 16px; }
          .baslik h1 { margin: 0 0 8px 0; font-size: 22px; letter-spacing: 1px; }
          .taraflar { display: flex; gap: 24px; margin-bottom: 16px; }
          .taraf { flex: 1; border: 1px solid #ddd; padding: 10px; font-size: 12px; }
          .etiket { font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666; margin-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #f0f0f0; text-align: left; padding: 6px; border: 1px solid #ddd; }
          td { padding: 6px; border: 1px solid #ddd; vertical-align: top; }
          tfoot td { border: none; padding: 4px 6px; }
          .sag { text-align: right; }
          small { color: #666; }
        </style>
      </head>
      <body>
        <div class="fatura">
          <div class="baslik">
            <div>
              <h1>FATURA</h1>
              <div>Belge No: <b><xsl:value-of select="inv:Invoice/cbc:ID"/></b></div>
              <div>Tarih: <xsl:value-of select="inv:Invoice/cbc:IssueDate"/></div>
              <div>ETTN: <xsl:value-of select="inv:Invoice/cbc:UUID"/></div>
            </div>
            <div class="sag">
              <div>Döviz: <b><xsl:value-of select="inv:Invoice/cbc:DocumentCurrencyCode"/></b></div>
              <div>Profil: <xsl:value-of select="inv:Invoice/cbc:ProfileID"/></div>
            </div>
          </div>

          <div class="taraflar">
            <div class="taraf">
              <div class="etiket">Satıcı</div>
              <div><b><xsl:value-of select="inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PartyLegalEntity/cbc:RegistrationName"/></b></div>
              <div>Vergi No: <xsl:value-of select="inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PartyIdentification/cbc:ID"/></div>
              <div>Vergi Dairesi: <xsl:value-of select="inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PartyTaxScheme/cac:TaxScheme/cbc:Name"/></div>
              <div><xsl:value-of select="inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PostalAddress/cbc:StreetName"/></div>
              <div><xsl:value-of select="inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PostalAddress/cbc:CityName"/></div>
            </div>
            <div class="taraf">
              <div class="etiket">Alıcı</div>
              <div><b><xsl:value-of select="inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PartyLegalEntity/cbc:RegistrationName"/></b></div>
              <div>Vergi No: <xsl:value-of select="inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PartyIdentification/cbc:ID"/></div>
              <div>Vergi Dairesi: <xsl:value-of select="inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PartyTaxScheme/cac:TaxScheme/cbc:Name"/></div>
              <div><xsl:value-of select="inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PostalAddress/cbc:StreetName"/></div>
              <div><xsl:value-of select="inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PostalAddress/cbc:CityName"/></div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Mal / Hizmet</th>
                <th>Miktar</th>
                <th>Birim Fiyat</th>
                <th>KDV %</th>
                <th>Matrah</th>
                <th>KDV</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="inv:Invoice/cac:InvoiceLine">
                <tr>
                  <td><xsl:value-of select="cbc:ID"/></td>
                  <td>
                    <div><xsl:value-of select="cac:Item/cbc:Name"/></div>
                    <xsl:if test="cac:Item/cbc:Description">
                      <small><xsl:value-of select="cac:Item/cbc:Description"/></small>
                    </xsl:if>
                  </td>
                  <td class="sag">
                    <xsl:value-of select="cbc:InvoicedQuantity"/>
                    <xsl:text> </xsl:text>
                    <xsl:value-of select="cbc:InvoicedQuantity/@unitCode"/>
                  </td>
                  <td class="sag"><xsl:value-of select="cac:Price/cbc:PriceAmount"/></td>
                  <td class="sag"><xsl:value-of select="cac:TaxTotal/cac:TaxSubtotal/cbc:Percent"/></td>
                  <td class="sag"><xsl:value-of select="cbc:LineExtensionAmount"/></td>
                  <td class="sag"><xsl:value-of select="cac:TaxTotal/cbc:TaxAmount"/></td>
                </tr>
              </xsl:for-each>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="5" class="sag">KDV Hariç Toplam</td>
                <td class="sag"><xsl:value-of select="inv:Invoice/cac:LegalMonetaryTotal/cbc:TaxExclusiveAmount"/></td>
                <td/>
              </tr>
              <tr>
                <td colspan="5" class="sag">KDV Toplam</td>
                <td/>
                <td class="sag"><xsl:value-of select="inv:Invoice/cac:TaxTotal/cbc:TaxAmount"/></td>
              </tr>
              <tr>
                <td colspan="5" class="sag"><b>Genel Toplam</b></td>
                <td colspan="2" class="sag">
                  <b>
                    <xsl:value-of select="inv:Invoice/cac:LegalMonetaryTotal/cbc:PayableAmount"/>
                    <xsl:text> </xsl:text>
                    <xsl:value-of select="inv:Invoice/cbc:DocumentCurrencyCode"/>
                  </b>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
