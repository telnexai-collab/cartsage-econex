'use client'

import { motion } from 'framer-motion'
import { Box } from '@chakra-ui/react'

interface BlobCharactersProps {
    lookAtX?: number
    lookAtY?: number
    isCoveringEyes?: boolean
    showOops?: boolean
}

export default function BlobCharacters({
    lookAtX = 0,
    lookAtY = 0,
    isCoveringEyes = false,
    showOops = false,
}: BlobCharactersProps) {
    // Eye movement calculation
    const eyeOffsetX = lookAtX * 4
    const eyeOffsetY = lookAtY * 3

    return (
        <Box position="relative" w="350px" h="280px">
            {/* Green Blob (Left) */}
            <motion.div
                style={{
                    position: 'absolute',
                    left: '20px',
                    bottom: '20px',
                    width: '100px',
                    height: '120px',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                    borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
                    boxShadow: '0 10px 40px rgba(16, 185, 129, 0.4)',
                }}
                animate={{
                    y: [0, -8, 0],
                    rotate: [-2, 2, -2],
                }}
                transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: 'easeInOut',
                }}
            >
                {/* Eyes */}
                {!isCoveringEyes && (
                    <Box position="absolute" top="35px" left="50%" transform="translateX(-50%)">
                        <Box display="flex" gap="12px">
                            {/* Left Eye */}
                            <Box
                                w="16px"
                                h="20px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '8px',
                                        height: '10px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 4,
                                        y: eyeOffsetY - 5,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                            {/* Right Eye */}
                            <Box
                                w="16px"
                                h="20px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '8px',
                                        height: '10px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 4,
                                        y: eyeOffsetY - 5,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                        </Box>
                    </Box>
                )}
                {/* Covering Eyes (Hands) */}
                {isCoveringEyes && (
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        style={{
                            position: 'absolute',
                            top: '30px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            fontSize: '24px',
                        }}
                    >
                        🙈
                    </motion.div>
                )}
                {/* Smile */}
                <Box
                    position="absolute"
                    bottom="25px"
                    left="50%"
                    transform="translateX(-50%)"
                    w="20px"
                    h="10px"
                    borderBottom="3px solid white"
                    borderRadius="0 0 50% 50%"
                />
            </motion.div>

            {/* Purple Blob (Center - Main) */}
            <motion.div
                style={{
                    position: 'absolute',
                    left: '110px',
                    bottom: '40px',
                    width: '130px',
                    height: '160px',
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                    borderRadius: '50% 50% 50% 50% / 60% 60% 40% 40%',
                    boxShadow: '0 10px 40px rgba(139, 92, 246, 0.4)',
                    zIndex: 2,
                }}
                animate={{
                    y: [0, -10, 0],
                    rotate: [1, -1, 1],
                }}
                transition={{
                    duration: 2.5,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: 0.2,
                }}
            >
                {/* Eyes */}
                {!isCoveringEyes && !showOops && (
                    <Box position="absolute" top="45px" left="50%" transform="translateX(-50%)">
                        <Box display="flex" gap="18px">
                            <Box
                                w="20px"
                                h="26px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '10px',
                                        height: '12px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 5,
                                        y: eyeOffsetY - 6,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                            <Box
                                w="20px"
                                h="26px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '10px',
                                        height: '12px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 5,
                                        y: eyeOffsetY - 6,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                        </Box>
                    </Box>
                )}
                {/* Oops Face */}
                {showOops && (
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1, rotate: [0, -5, 5, 0] }}
                        transition={{ duration: 0.5 }}
                        style={{
                            position: 'absolute',
                            top: '35px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            textAlign: 'center',
                        }}
                    >
                        <Box fontSize="28px">😬</Box>
                        <Box color="white" fontSize="12px" fontWeight="bold" mt={1}>
                            Oops!
                        </Box>
                    </motion.div>
                )}
                {/* Covering Eyes */}
                {isCoveringEyes && !showOops && (
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        style={{
                            position: 'absolute',
                            top: '40px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            fontSize: '32px',
                        }}
                    >
                        🙈
                    </motion.div>
                )}
                {/* Smile */}
                {!showOops && (
                    <Box
                        position="absolute"
                        bottom="35px"
                        left="50%"
                        transform="translateX(-50%)"
                        w="28px"
                        h="14px"
                        borderBottom="4px solid white"
                        borderRadius="0 0 50% 50%"
                    />
                )}
            </motion.div>

            {/* Orange Blob (Right) */}
            <motion.div
                style={{
                    position: 'absolute',
                    right: '20px',
                    bottom: '10px',
                    width: '90px',
                    height: '100px',
                    background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
                    borderRadius: '50% 50% 50% 50% / 55% 55% 45% 45%',
                    boxShadow: '0 10px 40px rgba(245, 158, 11, 0.4)',
                }}
                animate={{
                    y: [0, -6, 0],
                    rotate: [2, -2, 2],
                }}
                transition={{
                    duration: 2.8,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: 0.4,
                }}
            >
                {/* Eyes */}
                {!isCoveringEyes && (
                    <Box position="absolute" top="28px" left="50%" transform="translateX(-50%)">
                        <Box display="flex" gap="10px">
                            <Box
                                w="14px"
                                h="18px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '7px',
                                        height: '9px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 3.5,
                                        y: eyeOffsetY - 4.5,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                            <Box
                                w="14px"
                                h="18px"
                                bg="white"
                                borderRadius="50%"
                                position="relative"
                                overflow="hidden"
                            >
                                <motion.div
                                    style={{
                                        position: 'absolute',
                                        width: '7px',
                                        height: '9px',
                                        background: '#1a1a2e',
                                        borderRadius: '50%',
                                        top: '50%',
                                        left: '50%',
                                    }}
                                    animate={{
                                        x: eyeOffsetX - 3.5,
                                        y: eyeOffsetY - 4.5,
                                    }}
                                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                                />
                            </Box>
                        </Box>
                    </Box>
                )}
                {/* Covering Eyes */}
                {isCoveringEyes && (
                    <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        style={{
                            position: 'absolute',
                            top: '25px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            fontSize: '20px',
                        }}
                    >
                        🙈
                    </motion.div>
                )}
                {/* Smile */}
                <Box
                    position="absolute"
                    bottom="22px"
                    left="50%"
                    transform="translateX(-50%)"
                    w="16px"
                    h="8px"
                    borderBottom="3px solid white"
                    borderRadius="0 0 50% 50%"
                />
            </motion.div>
        </Box>
    )
}
