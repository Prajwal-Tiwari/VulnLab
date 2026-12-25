pipeline {

    agent {
        label 'windows-docker'
    }

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
    }

    triggers {
        pollSCM('H/5 * * * *')
    }

    environment {
        IMAGE_TAG = "vulnlab:ci-${env.BUILD_NUMBER}"
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out source code...'
                checkout scm

                echo 'Current Git commit:'
                bat 'git rev-parse --short HEAD'
            }
        }

        stage('Verify Environment') {
            steps {
                echo 'Verifying build environment...'

                bat 'git --version'
                bat 'node --version'
                bat 'call npm.cmd --version'
                bat 'docker --version'
                bat 'docker info --format "{{.ServerVersion}}"'
            }
        }

        stage('Install Dependencies') {
            steps {
                echo 'Installing project dependencies...'

                bat 'call npm.cmd ci --include=dev'
            }
        }

        stage('Integration Tests') {
            steps {
                echo 'Running integration tests...'

                bat 'call npm.cmd test'
            }
        }

        stage('Build Docker Image') {
            steps {
                echo "Building Docker image: ${env.IMAGE_TAG}"

                bat 'docker build -t "%IMAGE_TAG%" .'
            }
        }

    }

    post {

        success {
            echo 'VulnLab CI pipeline completed successfully.'
            echo "Docker image created locally: ${env.IMAGE_TAG}"
        }

        failure {
            echo 'VulnLab CI pipeline failed.'
            echo 'Check the failed stage and console output for details.'
        }

        aborted {
            echo 'VulnLab CI pipeline was aborted or timed out.'
        }

    }
}