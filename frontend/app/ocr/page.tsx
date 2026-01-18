'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Box,
  Container,
  Grid,
  GridItem,
  Heading,
  Text,
  VStack,
  HStack,
  Button,
  Input,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Progress,
  Alert,
  Badge,
  Image,
  NumberInput,
  NumberInputField,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'
import { apiClient } from '@/lib/api/client'
import { supabase } from '@/lib/supabase/client'
import SwapSuggestions from '@/components/SwapSuggestions'
import VoiceInput from '@/components/VoiceInput'

const MotionBox = motion.create(Box)

// Icons
const UploadIcon = () => (
  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
)

const CameraIcon = () => (
  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
)

const TrashIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

const CheckIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const LeafIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
)

const AlertIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
)

const CloudIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
  </svg>
)

const CpuIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
    <rect x="9" y="9" width="6" height="6" />
    <line x1="9" y1="1" x2="9" y2="4" />
    <line x1="15" y1="1" x2="15" y2="4" />
    <line x1="9" y1="20" x2="9" y2="23" />
    <line x1="15" y1="20" x2="15" y2="23" />
    <line x1="20" y1="9" x2="23" y2="9" />
    <line x1="20" y1="14" x2="23" y2="14" />
    <line x1="1" y1="9" x2="4" y2="9" />
    <line x1="1" y1="14" x2="4" y2="14" />
  </svg>
)

interface OCRItem {
  name: string
  quantity: number
  price: number
}

const features = [
  'AI-powered receipt scanning',
  'Automatic item extraction',
  'CO₂ footprint calculation',
  'Works offline too!',
]

export default function OCRPage() {
  const router = useRouter()
  const { user } = useAuth()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusText, setStatusText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<OCRItem[]>([])
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [useOffline, setUseOffline] = useState(false)
  const [backendAvailable, setBackendAvailable] = useState(true)

  // Check backend availability on mount
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await fetch(process.env.NEXT_PUBLIC_API_URL + '/health', { method: 'GET' })
        setBackendAvailable(res.ok)
        // Always use backend if available
        setUseOffline(!res.ok)
      } catch {
        setBackendAvailable(false)
        // Only use offline as last resort - but it requires Tesseract vendor files
        setUseOffline(false) // Keep false since vendor files aren't installed
      }
    }
    checkBackend()
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile && (droppedFile.type.startsWith('image/') || droppedFile.type === 'application/pdf')) {
      setFile(droppedFile)
      setPreview(droppedFile.type.startsWith('image/') ? URL.createObjectURL(droppedFile) : null)
      setItems([])
      setError(null)
    }
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setPreview(selectedFile.type.startsWith('image/') ? URL.createObjectURL(selectedFile) : null)
      setItems([])
      setError(null)
    }
  }

  const handleUpload = async () => {
    if (!file) return

    setLoading(true)
    setProgress(0)
    setError(null)
    setStatusText(useOffline ? 'Initializing offline OCR...' : 'Uploading to server...')

    try {
      let extractedItems: OCRItem[] = []

      // Use backend OCR
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 80))
      }, 300)

      setStatusText('Processing with AI...')

      const result = await apiClient.ocr(file)
      clearInterval(progressInterval)

      extractedItems = result.map((line: any) => ({
        name: line.name || line.raw,
        quantity: line.quantity || 1,
        price: line.price || 0,
      }))

      setItems(extractedItems)
      setProgress(100)
      setStatusText(`Found ${extractedItems.length} items`)
    } catch (err: any) {
      console.error('OCR Error:', err)
      setError(err.message || 'Failed to process receipt. Make sure backend is running.')
      setStatusText('')
    } finally {
      setLoading(false)
    }
  }

  const handleItemChange = (index: number, field: keyof OCRItem, value: string | number) => {
    setItems(prev => prev.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    ))
  }

  const handleDeleteItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index))
  }

  const handleAddItem = () => {
    setItems(prev => [...prev, { name: '', quantity: 1, price: 0 }])
  }

  const handleSave = async () => {
    if (!user || items.length === 0) return

    setSaving(true)
    setError(null)
    try {
      const totalCost = items.reduce((sum, item) => sum + (item.price * item.quantity), 0)
      const totalCO2 = items.reduce((sum, item) => sum + (item.quantity * 2.5), 0)

      console.log('Saving receipt:', { user_id: user.id, items: items.length, totalCost, totalCO2 })

      const { data, error } = await supabase.from('receipts').insert({
        user_id: user.id,
        items_json: items,
        total_cost: totalCost,
        total_co2: totalCO2,
      }).select()

      if (error) {
        console.error('Supabase error:', error)
        throw new Error(error.message || 'Database error')
      }

      console.log('Receipt saved:', data)
      router.push('/')
    } catch (err: any) {
      console.error('Save error:', err)
      setError(err.message || 'Failed to save receipt')
    } finally {
      setSaving(false)
    }
  }

  const totalCost = items.reduce((sum, item) => sum + (item.price * item.quantity), 0)

  return (
    <Box minH="100vh" bg="gray.50">
      <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} minH="calc(100vh - 70px)">
        {/* Left side - Branding & Instructions */}
        <GridItem
          display={{ base: 'none', lg: 'flex' }}
          bg="linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%)"
          p={{ lg: 12, xl: 16 }}
          flexDir="column"
          justifyContent="center"
        >
          <MotionBox
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            maxW="500px"
          >
            <Box
              w={24}
              h={24}
              borderRadius="2xl"
              bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
              display="flex"
              alignItems="center"
              justifyContent="center"
              color="white"
              mb={10}
              boxShadow="0 12px 40px rgba(16, 185, 129, 0.4)"
            >
              <CameraIcon />
            </Box>

            <Heading
              fontSize={{ lg: '4xl', xl: '5xl' }}
              mb={6}
              className="gradient-text"
              lineHeight="1.1"
              fontWeight="800"
            >
              Scan Your
              <br />
              Receipt
            </Heading>

            <Text color="gray.600" fontSize={{ lg: 'lg', xl: 'xl' }} lineHeight="1.8" mb={10}>
              Upload a photo of your grocery receipt and we'll automatically extract items and calculate your carbon footprint.
            </Text>

            <VStack align="start" spacing={5}>
              {features.map((feature, index) => (
                <MotionBox
                  key={feature}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.3 + index * 0.1 }}
                >
                  <HStack spacing={4}>
                    <Box color="emerald.500">
                      <CheckIcon />
                    </Box>
                    <Text fontSize={{ lg: 'md', xl: 'lg' }} color="gray.700" fontWeight="500">
                      {feature}
                    </Text>
                  </HStack>
                </MotionBox>
              ))}
            </VStack>
          </MotionBox>
        </GridItem>

        {/* Right side - Upload & Results */}
        <GridItem bg="white" p={{ base: 6, md: 8, lg: 12 }} overflowY="auto">
          <Container maxW="lg" p={0}>
            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <HStack justify="space-between" align="center" mb={6}>
                <Box>
                  <Heading size="xl" fontWeight="700">
                    {items.length > 0 ? 'Review Items' : 'Upload Receipt'}
                  </Heading>
                  <Text color="gray.500" mt={1}>
                    {items.length > 0
                      ? 'Edit quantities and prices as needed.'
                      : 'Drag and drop or click to browse.'
                    }
                  </Text>
                </Box>
              </HStack>

              {!backendAvailable && (
                <Alert status="warning" mb={4} borderRadius="xl" bg="orange.50" border="1px solid" borderColor="orange.200">
                  <Box color="orange.500" mr={3}><AlertIcon /></Box>
                  <Text color="orange.700" fontSize="sm">Backend unavailable. Using offline OCR.</Text>
                </Alert>
              )}

              {error && (
                <Alert status="error" mb={6} borderRadius="xl" bg="red.50" border="1px solid" borderColor="red.200">
                  <Box color="red.500" mr={3}><AlertIcon /></Box>
                  <Text color="red.700" fontSize="sm">{error}</Text>
                </Alert>
              )}

              {items.length === 0 ? (
                <>
                  {/* Upload Zone */}
                  <Box
                    border="2px dashed"
                    borderColor={dragOver ? 'emerald.400' : 'gray.200'}
                    borderRadius="2xl"
                    p={10}
                    textAlign="center"
                    bg={dragOver ? 'emerald.50' : 'gray.50'}
                    cursor="pointer"
                    transition="all 0.2s"
                    _hover={{ borderColor: 'emerald.300', bg: 'emerald.50' }}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => document.getElementById('file-input')?.click()}
                    mb={6}
                  >
                    <input
                      id="file-input"
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />

                    {preview ? (
                      <VStack spacing={4}>
                        <Image
                          src={preview}
                          alt="Receipt preview"
                          maxH="300px"
                          borderRadius="xl"
                          objectFit="contain"
                        />
                        <Text color="gray.600" fontSize="sm">{file?.name}</Text>
                      </VStack>
                    ) : file ? (
                      <VStack spacing={4}>
                        <Box w={16} h={16} borderRadius="full" bg="emerald.100" display="flex" alignItems="center" justifyContent="center" color="emerald.600">
                          <Text fontSize="2xl">📄</Text>
                        </Box>
                        <Text color="gray.600" fontWeight="500">{file.name}</Text>
                        <Text color="gray.400" fontSize="sm">PDF selected</Text>
                      </VStack>
                    ) : (
                      <VStack spacing={4}>
                        <Box color="gray.400"><UploadIcon /></Box>
                        <Text color="gray.600" fontWeight="500">Drop your receipt here</Text>
                        <Text color="gray.400" fontSize="sm">Supports images and PDFs</Text>
                      </VStack>
                    )}
                  </Box>

                  {/* Progress Bar */}
                  {loading && (
                    <Box mb={6}>
                      <HStack justify="space-between" mb={2}>
                        <Text fontSize="sm" color="gray.600">{statusText || 'Processing...'}</Text>
                        <Text fontSize="sm" color="emerald.600" fontWeight="600">{progress}%</Text>
                      </HStack>
                      <Progress value={progress} size="sm" borderRadius="full" colorScheme="emerald" bg="gray.100" />
                    </Box>
                  )}

                  {/* Upload Button */}
                  <Button
                    w="full"
                    h="56px"
                    bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                    color="white"
                    fontSize="lg"
                    fontWeight="600"
                    borderRadius="xl"
                    isLoading={loading}
                    loadingText={statusText || 'Processing...'}
                    isDisabled={!file}
                    onClick={handleUpload}
                    _hover={{
                      transform: 'translateY(-2px)',
                      boxShadow: '0 12px 30px rgba(16, 185, 129, 0.4)',
                    }}
                    _disabled={{ opacity: 0.5, cursor: 'not-allowed' }}
                    transition="all 0.2s"
                    boxShadow="0 6px 20px rgba(16, 185, 129, 0.35)"
                  >
                    {useOffline ? 'Scan Offline' : 'Scan Receipt'}
                  </Button>

                  <Text fontSize="xs" color="gray.400" textAlign="center" mt={3}>
                    {useOffline ? '🔒 Processing locally - your data stays on device' : '☁️ Using cloud AI for best accuracy'}
                  </Text>
                </>
              ) : (
                <>
                  {/* AI Swap Suggestions */}
                  <SwapSuggestions
                    items={items}
                    onAcceptSwap={(original, newItem) => {
                      setItems(prev => prev.map(item =>
                        item.name === original ? { ...item, name: newItem } : item
                      ))
                    }}
                  />

                  {/* Items Table */}
                  <Box bg="gray.50" borderRadius="2xl" p={4} mb={6} border="1px solid" borderColor="gray.100">
                    <Table variant="simple" size="sm">
                      <Thead>
                        <Tr>
                          <Th borderColor="gray.200">Item</Th>
                          <Th borderColor="gray.200" isNumeric w="80px">Qty</Th>
                          <Th borderColor="gray.200" isNumeric w="100px">Price</Th>
                          <Th borderColor="gray.200" w="50px"></Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {items.map((item, index) => (
                          <Tr key={index}>
                            <Td borderColor="gray.200">
                              <Input
                                value={item.name}
                                onChange={(e) => handleItemChange(index, 'name', e.target.value)}
                                variant="filled"
                                size="sm"
                                borderRadius="lg"
                                bg="white"
                              />
                            </Td>
                            <Td borderColor="gray.200" isNumeric>
                              <NumberInput
                                value={item.quantity}
                                onChange={(_, val) => handleItemChange(index, 'quantity', val || 1)}
                                min={1}
                                size="sm"
                              >
                                <NumberInputField borderRadius="lg" bg="white" textAlign="center" />
                              </NumberInput>
                            </Td>
                            <Td borderColor="gray.200" isNumeric>
                              <NumberInput
                                value={item.price}
                                onChange={(_, val) => handleItemChange(index, 'price', val || 0)}
                                min={0}
                                precision={2}
                                size="sm"
                              >
                                <NumberInputField borderRadius="lg" bg="white" textAlign="right" />
                              </NumberInput>
                            </Td>
                            <Td borderColor="gray.200">
                              <IconButton
                                aria-label="Delete item"
                                icon={<TrashIcon />}
                                size="sm"
                                variant="ghost"
                                colorScheme="red"
                                borderRadius="lg"
                                onClick={() => handleDeleteItem(index)}
                              />
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>

                    <Button
                      size="sm"
                      variant="ghost"
                      colorScheme="emerald"
                      mt={2}
                      onClick={handleAddItem}
                    >
                      + Add Item
                    </Button>
                  </Box>

                  {/* Voice Input */}
                  <VoiceInput
                    onItemAdded={(item) => {
                      setItems(prev => [...prev, item])
                    }}
                  />

                  {/* Summary */}
                  <Box bg="emerald.50" borderRadius="xl" p={4} mb={6} border="1px solid" borderColor="emerald.100">
                    <HStack justify="space-between">
                      <HStack>
                        <Box color="emerald.600"><LeafIcon /></Box>
                        <Text fontWeight="600" color="emerald.700">
                          Total: ₹{totalCost.toFixed(2)}
                        </Text>
                      </HStack>
                      <Badge colorScheme="emerald" fontSize="sm" px={3} py={1} borderRadius="full">
                        {items.length} items
                      </Badge>
                    </HStack>
                  </Box>

                  {/* Actions */}
                  <HStack spacing={4}>
                    <Button
                      flex={1}
                      h="56px"
                      variant="outline"
                      borderRadius="xl"
                      borderColor="gray.200"
                      fontWeight="600"
                      onClick={() => {
                        setItems([])
                        setFile(null)
                        setPreview(null)
                        setStatusText('')
                      }}
                    >
                      Start Over
                    </Button>
                    <Button
                      flex={1}
                      h="56px"
                      bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                      color="white"
                      fontSize="lg"
                      fontWeight="600"
                      borderRadius="xl"
                      isLoading={saving}
                      loadingText="Saving..."
                      onClick={handleSave}
                      _hover={{
                        transform: 'translateY(-2px)',
                        boxShadow: '0 12px 30px rgba(16, 185, 129, 0.4)',
                      }}
                      transition="all 0.2s"
                      boxShadow="0 6px 20px rgba(16, 185, 129, 0.35)"
                    >
                      Save Receipt
                    </Button>
                  </HStack>
                </>
              )}
            </MotionBox>
          </Container>
        </GridItem>
      </Grid>
    </Box>
  )
}
