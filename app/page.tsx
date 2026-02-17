'use client'

import React, { useState, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { copyToClipboard } from '@/lib/clipboard'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { HiSparkles, HiCheck } from 'react-icons/hi'
import { RiRefreshLine, RiFileCopyLine, RiDeleteBinLine } from 'react-icons/ri'
import { Loader2 } from 'lucide-react'

const AGENT_ID = '6994a2d721f769b4354d8d8e'
const AGENT_NAME = 'Greeting Composer Agent'

const OCCASIONS = ['Birthday', 'Thank You', 'Congratulations', 'Holiday', 'Get Well', 'Anniversary', 'Custom']
const TONES = ['Casual', 'Formal', 'Funny', 'Heartfelt']

const SAMPLE_DATA = {
  recipientName: 'Sarah',
  occasion: 'Birthday',
  customOccasion: '',
  tone: 'Heartfelt',
  personalNote: 'We met in college and have been friends for over a decade',
  greeting: 'Happy Birthday, Sarah! Your friendship has been one of the greatest gifts in my life -- here\'s to another year of laughter, adventures, and memories we\'ll cherish forever. From our college days to now, every moment has been a treasure.',
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

export default function Page() {
  const [recipientName, setRecipientName] = useState('')
  const [occasion, setOccasion] = useState('')
  const [customOccasion, setCustomOccasion] = useState('')
  const [tone, setTone] = useState('Casual')
  const [personalNote, setPersonalNote] = useState('')
  const [greeting, setGreeting] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const outputRef = useRef<HTMLDivElement>(null)

  const agentActivity = useLyzrAgentEvents(sessionId)

  const handleToggleSample = useCallback((checked: boolean) => {
    setShowSampleData(checked)
    if (checked) {
      setRecipientName(SAMPLE_DATA.recipientName)
      setOccasion(SAMPLE_DATA.occasion)
      setCustomOccasion(SAMPLE_DATA.customOccasion)
      setTone(SAMPLE_DATA.tone)
      setPersonalNote(SAMPLE_DATA.personalNote)
      setGreeting(SAMPLE_DATA.greeting)
      setError('')
    } else {
      setRecipientName('')
      setOccasion('')
      setCustomOccasion('')
      setTone('Casual')
      setPersonalNote('')
      setGreeting('')
      setError('')
    }
  }, [])

  const handleGenerate = async () => {
    if (!recipientName.trim()) {
      setError('Please enter a recipient name')
      return
    }
    const selectedOccasion = occasion === 'Custom' ? customOccasion : occasion
    if (!selectedOccasion) {
      setError('Please select an occasion')
      return
    }

    setIsLoading(true)
    setError('')
    setGreeting('')
    setActiveAgentId(AGENT_ID)

    const message = `Recipient Name: ${recipientName.trim()}\nOccasion: ${selectedOccasion}\nTone: ${tone}\nPersonal Note: ${personalNote.trim() || 'None'}`

    try {
      const result = await callAIAgent(message, AGENT_ID)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      if (result?.success) {
        let greetingText = ''

        try {
          const parsed = parseLLMJson(result?.response?.result || result?.response)
          greetingText = parsed?.greeting || ''
        } catch {
          /* ignore parse error */
        }

        if (!greetingText) {
          greetingText = result?.response?.result?.greeting || ''
        }
        if (!greetingText) {
          greetingText = result?.response?.message || ''
        }
        if (!greetingText && result?.response?.result) {
          if (typeof result.response.result === 'string') {
            try {
              const innerParsed = parseLLMJson(result.response.result)
              greetingText = innerParsed?.greeting || ''
            } catch {
              greetingText = result.response.result
            }
          }
        }
        if (!greetingText && result?.raw_response) {
          try {
            const rawParsed = parseLLMJson(result.raw_response)
            greetingText = rawParsed?.greeting || ''
          } catch {
            /* ignore */
          }
        }

        if (greetingText) {
          setGreeting(greetingText)
          setTimeout(() => {
            outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }, 100)
        } else {
          setError('Could not parse greeting from the response. Please try again.')
        }
      } else {
        setError(result?.error || 'Failed to generate greeting. Please try again.')
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleCopy = async () => {
    const success = await copyToClipboard(greeting)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleRegenerate = () => {
    handleGenerate()
  }

  const handleStartFresh = () => {
    setRecipientName('')
    setOccasion('')
    setCustomOccasion('')
    setTone('Casual')
    setPersonalNote('')
    setGreeting('')
    setError('')
    setCopied(false)
    setShowSampleData(false)
  }

  const canSubmit = recipientName.trim().length > 0 && (occasion !== '' && (occasion !== 'Custom' || customOccasion.trim().length > 0))

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, hsl(350, 35%, 97%) 0%, hsl(340, 30%, 95%) 35%, hsl(330, 25%, 96%) 70%, hsl(355, 30%, 97%) 100%)' }}>
      <div className="max-w-xl mx-auto px-4 py-10 sm:py-16">
        {/* Sample Data Toggle */}
        <div className="flex items-center justify-end gap-2 mb-6">
          <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground cursor-pointer">Sample Data</Label>
          <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={handleToggleSample} />
        </div>

        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 mb-3">
            <HiSparkles className="w-7 h-7 text-primary" />
            <h1 className="font-serif text-4xl font-bold tracking-tight text-foreground">GreetBot</h1>
          </div>
          <p className="text-muted-foreground text-base">Personalized greetings for any occasion</p>
        </div>

        {/* Form Card */}
        <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-lg rounded-xl mb-6">
          <CardContent className="p-6 space-y-5">
            {/* Recipient Name */}
            <div className="space-y-2">
              <Label htmlFor="recipient" className="text-sm font-medium">Recipient Name <span className="text-destructive">*</span></Label>
              <Input
                id="recipient"
                type="text"
                placeholder="e.g., Sarah"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="bg-white/60 border-border"
              />
            </div>

            {/* Occasion */}
            <div className="space-y-2">
              <Label htmlFor="occasion" className="text-sm font-medium">Occasion <span className="text-destructive">*</span></Label>
              <Select value={occasion} onValueChange={setOccasion}>
                <SelectTrigger id="occasion" className="bg-white/60 border-border">
                  <SelectValue placeholder="Select an occasion" />
                </SelectTrigger>
                <SelectContent>
                  {OCCASIONS.map((occ) => (
                    <SelectItem key={occ} value={occ}>{occ}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {occasion === 'Custom' && (
                <Input
                  type="text"
                  placeholder="Enter custom occasion..."
                  value={customOccasion}
                  onChange={(e) => setCustomOccasion(e.target.value)}
                  className="mt-2 bg-white/60 border-border"
                />
              )}
            </div>

            {/* Tone */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Tone</Label>
              <div className="flex flex-wrap gap-2">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ${tone === t ? 'bg-primary text-primary-foreground shadow-md' : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Personal Note */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="note" className="text-sm font-medium">Personal Note (optional)</Label>
                <span className="text-xs text-muted-foreground">{personalNote.length}/300</span>
              </div>
              <Textarea
                id="note"
                placeholder="Add a personal touch (e.g., 'We met in college')"
                value={personalNote}
                onChange={(e) => {
                  if (e.target.value.length <= 300) {
                    setPersonalNote(e.target.value)
                  }
                }}
                rows={3}
                className="bg-white/60 border-border resize-none"
              />
            </div>

            {/* Error */}
            {error && (
              <p className="text-destructive text-sm text-center">{error}</p>
            )}

            {/* Generate Button */}
            <Button
              onClick={handleGenerate}
              disabled={isLoading || !canSubmit}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl h-11 text-base font-medium shadow-md transition-all duration-200"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <HiSparkles className="mr-2 h-4 w-4" />
                  Generate Greeting
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Loading Skeleton */}
        {isLoading && !greeting && (
          <Card className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] shadow-lg rounded-xl mb-6">
            <CardContent className="p-6 space-y-3">
              <div className="h-4 bg-muted rounded animate-pulse w-3/4" />
              <div className="h-4 bg-muted rounded animate-pulse w-full" />
              <div className="h-4 bg-muted rounded animate-pulse w-2/3" />
              <div className="h-4 bg-muted rounded animate-pulse w-5/6" />
            </CardContent>
          </Card>
        )}

        {/* Output Card */}
        {greeting && !isLoading && (
          <div ref={outputRef} className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="bg-white/85 backdrop-blur-[16px] border border-white/[0.18] shadow-xl rounded-xl" style={{ background: 'linear-gradient(135deg, hsla(350, 40%, 96%, 0.9) 0%, hsla(340, 35%, 94%, 0.9) 50%, hsla(345, 30%, 95%, 0.9) 100%)' }}>
              <CardContent className="p-6 relative">
                {/* Copy button - top right */}
                <button
                  type="button"
                  onClick={handleCopy}
                  className="absolute top-4 right-4 p-2 rounded-lg transition-all duration-200 hover:bg-secondary text-muted-foreground hover:text-foreground"
                  aria-label="Copy to clipboard"
                >
                  {copied ? (
                    <HiCheck className="w-5 h-5 text-green-600" />
                  ) : (
                    <RiFileCopyLine className="w-5 h-5" />
                  )}
                </button>

                {/* Greeting text */}
                <div className="pr-10 mb-6">
                  {greeting.includes('\n') || greeting.includes('**') || greeting.includes('# ') ? (
                    <div className="font-serif text-lg leading-relaxed text-foreground">
                      {renderMarkdown(greeting)}
                    </div>
                  ) : (
                    <p className="font-serif text-lg leading-relaxed text-foreground">{greeting}</p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-3 pt-4 border-t border-border/50">
                  <Button
                    variant="secondary"
                    onClick={handleRegenerate}
                    disabled={isLoading}
                    className="rounded-xl"
                  >
                    <RiRefreshLine className="mr-2 h-4 w-4" />
                    Regenerate
                  </Button>
                  <button
                    type="button"
                    onClick={handleStartFresh}
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors duration-200"
                  >
                    <RiDeleteBinLine className="h-4 w-4" />
                    Start Fresh
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Agent Activity Panel */}
        <div className="mt-6">
          <AgentActivityPanel {...agentActivity} />
        </div>

        {/* Agent Info Section */}
        <Card className="mt-6 bg-white/50 backdrop-blur-[8px] border border-white/[0.18] rounded-xl">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{AGENT_NAME}</p>
                <p className="text-xs text-muted-foreground truncate">ID: {AGENT_ID}</p>
              </div>
              {activeAgentId === AGENT_ID && (
                <span className="ml-auto text-xs text-primary font-medium flex-shrink-0">Active</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
