import { tr } from '../i18n/translate'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authApi, type CompanyLookup } from '../api/auth'
import { ApiError } from '../api/client'
import { Alert, Button, Card, Field, Input, Spinner, Textarea } from '../components/ui'
import { FlagField } from '../components/FlagField'
import { useCompanyCheck } from '../soc/useCompanyCheck'
import { sanitizePostalCodeInput } from '../lib/frenchAddress'
import { findCountrySuggestions } from '../lib/countries'
import { useAddressCheck } from '../lib/useAddressCheck'
import { dialog } from '../components/dialog'

export function Register() {
  const [socName, setSocName] = useState('')
  const [siret, setSiret] = useState('')
  const [description, setDescription] = useState('')
  const [infosWeb, setInfosWeb] = useState('')
  const [gerant, setGerant] = useState('')
  const [codeNaf, setCodeNaf] = useState('')
  const [urssaf, setUrssaf] = useState('')
  const [website, setWebsite] = useState('')
  const [street, setStreet] = useState('')
  const [zipCode, setZipCode] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [categorieEntreprise, setCategorieEntreprise] = useState('')
  const [dateCreation, setDateCreation] = useState('')
  const [dateFermeture, setDateFermeture] = useState('')
  const [adminFirstName, setAdminFirstName] = useState('')
  const [adminLastName, setAdminLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<CompanyLookup[]>([])
  const companyCheck = useCompanyCheck(socName, siret, codeNaf)
  const addressCheck = useAddressCheck(country, zipCode, city, street)
  const companyUnknownTitle = companyCheck.known === false ? tr('Soc.controle.inconnue') : undefined
  const siretTitle = companyCheck.siretFormatValid === false
    ? tr('Soc.controle.siret.invalide')
    : companyUnknownTitle
  const nafTitle = companyCheck.nafFlag === false ? tr('Soc.controle.naf.invalide') : undefined

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMessage(null)

    if (password !== confirmPassword) {
      setError('Les mots de passe ne correspondent pas')
      return
    }

    setSubmitting(true)
    try {
      const response = await authApi.registerSoc({
        socName,
        description: description || undefined,
        siret: siret || undefined,
        infosWeb: infosWeb || undefined,
        gerant: gerant || undefined,
        codeNaf: codeNaf || undefined,
        urssaf: urssaf || undefined,
        website: ensureHttps(website) || undefined,
        street: street || undefined,
        zipCode: zipCode || undefined,
        city: city || undefined,
        country: country || undefined,
        categorieEntreprise: categorieEntreprise || undefined,
        dateCreation: dateCreation || undefined,
        dateFermeture: dateFermeture || undefined,
        adminFirstName,
        adminLastName,
        username,
        email,
        password,
      })
      setMessage(response.message)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  async function searchCompany() {
    if (!socName.trim() && !siret.trim()) {
      setError('Saisissez le nom ou le SIRET de la société')
      return
    }
    setSearching(true)
    setError(null)
    try {
      const companies = await authApi.searchSoc(socName.trim() || undefined, siret.trim() || undefined)
      if (companies.length !== 1) {
        setSearchResults(companies)
        return
      }
      const company = companies[0]
      if (company.name) setSocName(company.name)
      if (company.infosWeb) setInfosWeb(company.infosWeb)
      if (company.siret) setSiret(company.siret)
       let generatedUsername = username
       if (company.gerant) {
         setGerant(company.gerant)
         generatedUsername = updateAdministrator(company.gerant)
       }
      if (company.codeNaf) setCodeNaf(company.codeNaf)
const companyWebsite = ensureHttps(company.website)
       setWebsite(companyWebsite)
       setEmail(buildCompanyEmail(generatedUsername, companyWebsite))
      if (company.street) setStreet(company.street)
      if (company.zipCode) setZipCode(company.zipCode)
      if (company.city) setCity(company.city)
      if (company.country) setCountry(company.country)
      if (company.categorieEntreprise) setCategorieEntreprise(company.categorieEntreprise)
      if (company.dateCreation) setDateCreation(company.dateCreation)
      if (company.dateFermeture) setDateFermeture(company.dateFermeture)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Recherche impossible')
    } finally {
      setSearching(false)
    }
  }

  async function clearCompanySearch() {
    if (!(await dialog.confirm(tr('Register.voulez.vous.effacer.tous.les.champs.du.formulaire'), { variant: 'warning', okLabel: tr('common.erase') }))) return

    setSocName('')
    setSiret('')
    setDescription('')
    setInfosWeb('')
    setGerant('')
    setCodeNaf('')
    setUrssaf('')
    setWebsite('')
    setStreet('')
    setZipCode('')
    setCity('')
    setCountry('')
    setCategorieEntreprise('')
    setDateCreation('')
    setDateFermeture('')
    setAdminFirstName('')
    setAdminLastName('')
    setUsername('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setSearchResults([])
    setError(null)
    setMessage(null)
  }

  function chooseCompany(company: CompanyLookup) {
    if (company.name) setSocName(company.name)
    if (company.infosWeb) setInfosWeb(company.infosWeb)
    if (company.siret) setSiret(company.siret)
     let generatedUsername = username
     if (company.gerant) {
       setGerant(company.gerant)
       generatedUsername = updateAdministrator(company.gerant)
     }
    if (company.codeNaf) setCodeNaf(company.codeNaf)
     const companyWebsite = ensureHttps(company.website)
     setWebsite(companyWebsite)
     setEmail(buildCompanyEmail(generatedUsername, companyWebsite))
    if (company.street) setStreet(company.street)
    if (company.zipCode) setZipCode(company.zipCode)
    if (company.city) setCity(company.city)
    if (company.country) setCountry(company.country)
    if (company.categorieEntreprise) setCategorieEntreprise(company.categorieEntreprise)
    if (company.dateCreation) setDateCreation(company.dateCreation)
    if (company.dateFermeture) setDateFermeture(company.dateFermeture)
    setSearchResults([])
  }

  function ensureHttps(value: string | null | undefined): string {
    const website = value?.trim() ?? ''
    if (!website) return ''
    return /^https?:\/\//i.test(website) ? website.replace(/^http:\/\//i, 'https://') : `https://${website}`
  }

  function updateAdministrator(value: string): string {
    const parts = value.trim().split(/\s+/).filter(Boolean)
    if (parts.length < 2) return username
    const firstName = parts[0]
    const lastName = parts.slice(1).join(' ')
    setAdminFirstName(firstName)
    setAdminLastName(lastName)
    const generatedUsername = sanitizeUsername(`${firstName[0]}${lastName}`)
    setUsername(generatedUsername)
    return generatedUsername
  }

  function sanitizeUsername(value: string): string {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 50)
  }

  function buildCompanyEmail(currentUsername: string, site: string): string {
    const domain = site.trim().replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '').toLowerCase()
    return currentUsername && domain ? `${currentUsername}@${domain}` : ''
  }

  if (message) {
    return (
      <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 p-6">
        <Card className="w-full max-w-lg p-8">
          <div className="mb-6 text-center">
            <div id="Register.e" className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-600 text-xl font-extrabold text-white">
              {tr('Register.e')}
            </div>
            <h1 className="text-2xl font-bold text-gray-900" id="Register.verifiez.votre.boite.mail">{tr('Register.verifiez.votre.boite.mail')}</h1>
            <p id="Register.message" className="mt-1 text-sm text-gray-500">{message}</p>
          </div>
          <Alert id="Register.cliquez.sur.le.lien.recu.pour.valider.votre.inscription.et.a" variant="success">
            {tr('Register.cliquez.sur.le.lien.recu.pour.valider.votre.inscription.et.a')}
          </Alert>

          <p id="Register.deja.valide" className="mt-6 text-center text-sm text-gray-600">
            {tr('Register.deja.valide')}{' '}
            <Link
              id="Register.se.connecter"
              to="/login"
              className="font-medium text-brand-600 hover:text-brand-700"
            >
              {tr('Register.se.connecter')}
            </Link>
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 p-6">
      <Card className="w-full max-w-lg p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900" id="Register.inscrire.votre.societe">{tr('Register.inscrire.votre.societe')}</h1>
          <p id="Register.creez.le.compte.administrateur.de.votre.societe" className="mt-1 text-sm text-gray-500">
            {tr('Register.creez.le.compte.administrateur.de.votre.societe')}
          </p>
        </div>

        {error && (
          <div className="mb-4">
            <Alert id="Register.error">{error}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FlagField label={tr('Register.nom.de.la.societe')} id="Register.nom.de.la.societe" valid={companyCheck.nameFlag} kind="warning" title={companyUnknownTitle}>
              <Input
                id="Register.nom.de.la.societe.input"
                type="text"
                value={socName}
                onChange={(e) => setSocName(e.target.value)}
                required
                placeholder={tr('Register.ma.societe.de.conseil')}
              />
            </FlagField>

            <FlagField label={tr('Register.siret.optionnel')} id="Register.siret.optionnel" valid={companyCheck.siretFlag} kind="warning" title={siretTitle}>
              <div className="flex flex-wrap gap-2">
              <Input
                id="Register.siret.optionnel.input"
                className="basis-full"
                type="text"
                value={siret}
                onChange={(e) => setSiret(e.target.value)}
                placeholder="123 456 789 00012"
              />
                <div className="basis-full flex justify-start gap-2">
                  <Button id="Register.search" type="button" onClick={searchCompany} disabled={searching} className="w-auto whitespace-nowrap">
                    {searching ? 'Recherche…' : 'Rechercher'}
                  </Button>
                  <Button id="Register.effacer" type="button" onClick={clearCompanySearch} className="w-auto whitespace-nowrap !bg-gray-100 !text-gray-700 hover:!bg-gray-200">
                    {tr('Register.effacer')}
                  </Button>
                </div>
              </div>
            </FlagField>
          </div>

          <Field label={tr('Register.informations.web')} id="Register.informations.web">
            <Textarea id="Register.informations.web.textarea" rows={3} value={infosWeb} onChange={(e) => setInfosWeb(e.target.value)} />
          </Field>

          <Field label={tr('Register.description')} id="Register.description">
            <Textarea id="Register.description.textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          <Field label={tr('Register.gerant')} id="Register.gerant">
            <Input id="Register.gerant.input" value={gerant} onChange={(e) => setGerant(e.target.value)} />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Register.prenom.de.l.administrateur')} id="Register.prenom.de.l.administrateur">
              <Input id="Register.prenom.de.l.administrateur.input" type="text" value={adminFirstName} onChange={(e) => setAdminFirstName(e.target.value)} required placeholder={tr('Register.marie')} />
            </Field>
            <Field label={tr('Register.nom.de.l.administrateur')} id="Register.nom.de.l.administrateur">
              <Input id="Register.nom.de.l.administrateur.input" type="text" value={adminLastName} onChange={(e) => setAdminLastName(e.target.value)} required placeholder={tr('Register.durand')} />
            </Field>
          </div>

          <FlagField label={tr('Register.activite.principale.code.naf')} id="Register.activite.principale.code.naf" valid={companyCheck.nafFlag} kind="warning" title={nafTitle}>
            <Input id="Register.activite.principale.code.naf.input" value={codeNaf} onChange={(e) => setCodeNaf(e.target.value)} />
          </FlagField>
          <Field label={tr('Register.urssaf')} id="Register.urssaf">
            <Input id="Register.urssaf.input" value={urssaf} onChange={(e) => setUrssaf(e.target.value)} />
          </Field>
          <Field label={tr('Register.site.web')} id="Register.site.web">
            <Input id="Register.site.web.input" aria-label={tr('Register.site.web')} type="url" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </Field>
          <fieldset className="space-y-4 rounded-lg border border-gray-200 p-4">
            <legend id="Register.adresse.de.la.societe" className="px-1 text-sm font-medium text-gray-700">{tr('Register.adresse.de.la.societe')}</legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FlagField label={tr('Register.pays')} id="Register.pays" valid={addressCheck.countryValid} kind="warning">
                <Input
                  id="Register.pays.input"
                  list="Register.pays.suggestions"
                  value={country}
                  onChange={(e) => {
                    const nextCountry = e.target.value
                    setCountry(nextCountry)
                    setZipCode((previous) => sanitizePostalCodeInput(previous, nextCountry))
                  }}
                  placeholder={tr('Register.pays')}
                />
                <datalist id="Register.pays.suggestions">
                  {findCountrySuggestions(country).map((value) => (
                    <option key={value} value={value.toUpperCase()} />
                  ))}
                </datalist>
              </FlagField>
              <FlagField label={tr('Register.code.postal')} id="Register.code.postal" valid={addressCheck.postalCodeValid} kind="warning">
                <Input id="Register.code.postal.input" value={zipCode} onChange={(e) => setZipCode(sanitizePostalCodeInput(e.target.value, country))} placeholder={tr('Register.code.postal')} />
              </FlagField>
              <FlagField label={tr('Register.ville')} id="Register.ville" valid={addressCheck.cityValid} kind="warning">
                <Input id="Register.ville.input" value={city} onChange={(e) => setCity(e.target.value)} onBlur={() => void addressCheck.verifyCity()} placeholder={tr('Register.ville')} />
              </FlagField>
              <FlagField label={tr('Register.rue')} id="Register.rue" valid={addressCheck.streetValid} kind="warning">
                <Input id="Register.rue.input" value={street} onChange={(e) => setStreet(e.target.value)} onBlur={() => void addressCheck.verifyStreet()} placeholder={tr('Register.rue')} />
              </FlagField>
            </div>
          </fieldset>

          <Field label={tr('Register.categorie.entreprise')} id="Register.categorie.entreprise">
            <Input id="Register.categorie.entreprise.input" value={categorieEntreprise} onChange={(e) => setCategorieEntreprise(e.target.value)} />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Register.date.de.creation')} id="Register.date.de.creation">
              <Input id="Register.date.de.creation.input" type="date" value={dateCreation} onChange={(e) => setDateCreation(e.target.value)} />
            </Field>
            <Field label={tr('Register.date.de.fermeture')} id="Register.date.de.fermeture">
              <Input id="Register.date.de.fermeture.input" type="date" value={dateFermeture} onChange={(e) => setDateFermeture(e.target.value)} />
            </Field>
          </div>

          <Field label={tr('Register.nom.d.utilisateur')} id="Register.nom.d.utilisateur">
            <Input
              id="Register.nom.d.utilisateur.input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              placeholder={tr('Register.marie.durand')}
            />
          </Field>

          <Field label={tr('Register.adresse.e.mail')} id="Register.adresse.e.mail">
            <Input
              id="Register.adresse.e.mail.input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder={tr('Register.marie.durand.exemple.fr')}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Register.mot.de.passe')} id="Register.mot.de.passe">
              <Input
                id="Register.mot.de.passe.input"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
            </Field>

            <Field label={tr('Register.confirmer.le.mot.de.passe')} id="Register.confirmer.le.mot.de.passe">
              <Input
                id="Register.confirmer.le.mot.de.passe.input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="••••••••"
              />
            </Field>
          </div>

          <Button id="Register.creer.mon.compte" type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Spinner className="border-white border-t-transparent" /> : null}
            {tr('Register.creer.mon.compte')}
          </Button>
        </form>

        <p id="Register.deja.un.compte" className="mt-6 text-center text-sm text-gray-600">
          {tr('Register.deja.un.compte')}{' '}
          <Link
            id="Register.se.connecter.2"
            to="/login"
            className="font-medium text-brand-600 hover:text-brand-700"
          >
            {tr('Register.se.connecter')}
          </Link>
        </p>
      </Card>
      {searchResults.length > 1 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900" id="Register.choisir.une.societe">{tr('Register.choisir.une.societe')}</h3>
            <div className="mt-4 space-y-2">
              {searchResults.map((company, index) => (
                <button id={`Register.company.${index}`} key={`${company.siret ?? company.name}-${index}`} type="button" onClick={() => chooseCompany(company)} className="w-full rounded-lg border border-gray-200 p-3 text-left hover:border-brand-500 hover:bg-brand-50">
                  <span id={`Register.company.${index}.name`} className="block font-medium text-gray-900">{company.name ?? 'Société sans nom'}</span>
                  <span id={`Register.company.${index}.details`} className="text-sm text-gray-500">{company.siret ?? 'SIRET inconnu'} · {company.city ?? 'Ville inconnue'}</span>
                </button>
              ))}
            </div>
            <Button id="Register.annuler" type="button" onClick={() => setSearchResults([])} className="mt-4 w-auto !bg-gray-100 !text-gray-700">{tr('Register.annuler')}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
